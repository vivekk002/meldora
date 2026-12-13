import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { disconnectGitHubUserAuthorization } from "@/lib/github/oauth";
import { allowedGitHubRequestOrigin } from "@/lib/github/request-origin";
import { logger } from "@/lib/logger";

export async function DELETE(request: Request) {
  const session = await auth();
  if (!session?.user.id) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  if (!allowedGitHubRequestOrigin(request)) return NextResponse.json({ error: "Request origin not allowed" }, { status: 403 });
  try {
    await disconnectGitHubUserAuthorization(session.user.id);
    return NextResponse.json({ ok: true });
  } catch (error) {
    logger.error("Failed to disconnect GitHub account", { error });
    return NextResponse.json({ error: "Unable to disconnect GitHub. Please try again." }, { status: 500 });
  }
}
