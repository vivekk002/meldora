import { auth as clerkAuth, clerkClient } from "@clerk/nextjs/server";
import { logger } from "@/lib/logger";
import { NextRequest, NextResponse } from "next/server";
import { prisma } from "@/lib/prisma";
import { provisionUserSchema } from "@/lib/validation";
import { auth } from "@/lib/auth";
import { createDefaultProject } from "@/lib/default-project";

export async function POST(req: NextRequest) {
  let body: unknown;
  try {
    body = await req.json();
  } catch {
    return NextResponse.json({ error: "Invalid JSON body" }, { status: 400 });
  }

  const parsed = provisionUserSchema.safeParse(body);
  if (!parsed.success) {
    return NextResponse.json(
      { error: parsed.error.issues[0]?.message ?? "Invalid input" },
      { status: 400 },
    );
  }

  const { role } = parsed.data;

  try {
    const { userId } = await clerkAuth();
    if (!userId) {
      return NextResponse.json({ error: "Authentication required" }, { status: 401 });
    }

    const clerk = await clerkClient();
    const identity = await clerk.users.getUser(userId);
    const email = identity.primaryEmailAddress?.emailAddress.toLowerCase();
    if (!email) {
      return NextResponse.json(
        { error: "Your Clerk account must have a primary email address" },
        { status: 400 },
      );
    }

    const existingUser = await auth();
    if (existingUser) {
      const verifiedEmail = identity.primaryEmailAddress?.verification?.status === "verified" ? email : undefined;
      if (verifiedEmail && verifiedEmail !== existingUser.user.email?.toLowerCase()) {
        const owner = await prisma.user.findUnique({ where: { email: verifiedEmail }, select: { id: true } });
        if (owner && owner.id !== existingUser.user.id) return NextResponse.json({ error: "An account with this email already exists" }, { status: 409 });
      }
      await prisma.user.update({
        where: { id: existingUser.user.id },
        data: { image: identity.hasImage ? identity.imageUrl : null, name: [identity.firstName, identity.lastName].filter(Boolean).join(" ") || null, ...(verifiedEmail ? { email: verifiedEmail } : {}) },
      });
      return NextResponse.json({ message: "User already registered" });
    }

    const existingEmail = await prisma.user.findUnique({ where: { email } });
    if (existingEmail) {
      return NextResponse.json(
        { error: "An account with this email already exists" },
        { status: 409 },
      );
    }

    const name = [identity.firstName, identity.lastName].filter(Boolean).join(" ") || null;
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
    logger.error("Registration failed", { error: err });
    return NextResponse.json(
      { error: "Internal server error" },
      { status: 500 },
    );
  }
}
