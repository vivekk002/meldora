import { auth as clerkAuth, clerkClient } from "@clerk/nextjs/server";
import { logger } from "@/lib/logger";
import { after, NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { provisionUserSchema } from "@/lib/validation";
import { Prisma } from "@prisma/client";
import { createDefaultProject } from "@/lib/default-project";
import { readBoundedJson } from "@/lib/bounded-json";
import { SMALL_JSON_BODY_MAX_BYTES } from "@/lib/request-limits";

const profileFields = { id: true, clerkId: true, email: true, image: true, name: true, updatedAt: true } as const;
type Profile = Prisma.UserGetPayload<{ select: typeof profileFields }>;

async function getIdentity(userId: string) {
  const clerk = await clerkClient();
  return clerk.users.getUser(userId);
}

async function syncProfile(user: Profile, identity: Awaited<ReturnType<typeof getIdentity>>) {
  const primary = identity.primaryEmailAddress;
  const email = primary?.verification?.status === "verified" ? primary.emailAddress.toLowerCase() : user.email;
  const name = [identity.firstName, identity.lastName].filter(Boolean).join(" ") || null;
  const image = identity.hasImage ? identity.imageUrl : null;
  if (name === user.name && image === user.image && email === user.email) return true;
  // A delayed refresh must never overwrite a newer account edit.
  const result = await prisma.user.updateMany({
    where: { id: user.id, clerkId: user.clerkId, updatedAt: user.updatedAt },
    data: { name, image, email },
  });
  return result.count === 1;
}

export async function POST(req: NextRequest) {
  const body = await readBoundedJson(req, SMALL_JSON_BODY_MAX_BYTES);
  if ("error" in body) return NextResponse.json({ error: body.error === "too_large" ? "Request is too large" : "Invalid JSON body" }, { status: body.error === "too_large" ? 413 : 400 });
  const parsed = provisionUserSchema.safeParse(body.value);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 },
    );
  }

  const { role, purpose } = parsed.data;
  let creatingFor: string | null = null;

  try {
    const { userId } = await clerkAuth();
    if (!userId) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const findUser = () => prisma.user.findUnique({ where: { clerkId: userId }, select: profileFields });
    // A returning user already has a verified Clerk session and a local identity.
    // Only the profile refresh can wait. New accounts still require server-side identity data.
    const knownUser = purpose === "login" ? await findUser() : null;
    if (knownUser) {
      after(async () => {
        try {
          await syncProfile(knownUser, await getIdentity(userId));
        } catch {
          logger.warn("Background Clerk profile sync failed");
        }
      });
      return NextResponse.json({ message: "User already registered" });
    }

    const [identity, existingUser] = await Promise.all([
      getIdentity(userId),
      purpose === "login" ? null : findUser(),
    ]);
    const email = identity.primaryEmailAddress?.emailAddress.toLowerCase();
    if (!email) {
      return NextResponse.json(
        { error: "Your Clerk account must have a primary email address" },
        { status: 400 },
      );
    }

    if (existingUser) {
      const synced = await syncProfile(existingUser, identity);
      if (!synced && purpose === "sync") {
        return NextResponse.json({ error: "Your profile changed while saving. Please try again." }, { status: 409 });
      }
      return NextResponse.json({ message: "User already registered" });
    }

    // Unique constraints protect concurrent requests without a separate email lookup.
    const name = [identity.firstName, identity.lastName].filter(Boolean).join(" ") || null;
    creatingFor = userId;
    const result = await prisma.$transaction(async (tx) => {
      const user = await tx.user.create({
        data: { clerkId: userId, name, email, image: identity.hasImage ? identity.imageUrl : null, password: null, role },
        select: { id: true, name: true, email: true, role: true, createdAt: true },
      });

      let workspace: { id: string; name: string } | null = null;
      if (role === "ADMIN") {
        workspace = await tx.workspace.create({
          data: {
            name: `${name || "My"}'s Workspace`,
            members: { create: [{ userId: user.id, role: "ADMIN" }] },
          },
          select: { id: true, name: true },
        });
        await createDefaultProject(tx, workspace.id, user.id);
      }
      return { user, workspace };
    });

    return NextResponse.json(
      { message: "User registered successfully", ...result },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof Prisma.PrismaClientKnownRequestError && err.code === "P2002") {
      if (creatingFor && await prisma.user.findUnique({ where: { clerkId: creatingFor }, select: { id: true } })) {
        return NextResponse.json({ message: "User already registered" });
      }
      return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
    }
    logger.error("Registration failed", { type: err instanceof Error ? err.name : "Unknown" });
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
