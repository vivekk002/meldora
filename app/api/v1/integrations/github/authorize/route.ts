import { randomBytes, createHash } from "node:crypto";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { getActiveWorkspace } from "@/lib/active-workspace";
import { prisma } from "@/lib/prisma";
import { allowedGitHubRequestOrigin } from "@/lib/github/request-origin";

export async function POST(request: Request) {
  const session = await auth();
  if (!session?.user.id) return NextResponse.json({ error: "Sign in first" }, { status: 401 });
  const workspace = await getActiveWorkspace(session.user.id);
  if (!workspace) return NextResponse.json({ error: "Workspace not found" }, { status: 404 });
  const clientId = process.env.GITHUB_APP_CLIENT_ID;
  const callback = process.env.GITHUB_APP_CALLBACK_URL;
  if (!clientId || !callback) return NextResponse.json({ error: "GitHub integration is not configured" }, { status: 503 });
  if (!allowedGitHubRequestOrigin(request, true)) return NextResponse.json({ error: "Open the app using the origin configured in GITHUB_APP_CALLBACK_URL, then try again." }, { status: 403 });
  const state = randomBytes(32).toString("base64url");
  const verifier = randomBytes(32).toString("base64url");
  const stateHash = createHash("sha256").update(state).digest("hex");
  await prisma.gitHubConnectionAttempt.create({ data: { userId: session.user.id, workspaceId: workspace.workspaceId, flow: "USER_AUTHORIZATION", stateHash, expiresAt: new Date(Date.now() + 10 * 60_000) } });
  const url = new URL("https://github.com/login/oauth/authorize");
  url.search = new URLSearchParams({ client_id: clientId, redirect_uri: callback, state, scope: "offline_access", code_challenge: createHash("sha256").update(verifier).digest("base64url"), code_challenge_method: "S256" }).toString();
  const response = NextResponse.json({ url: url.toString() });
  response.cookies.set("github-oauth", `${state}.${verifier}`, { httpOnly: true, sameSite: "lax", secure: new URL(callback).protocol === "https:", path: "/api/v1/integrations/github/callback", maxAge: 600 });
  return response;
}
