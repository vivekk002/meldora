import { createHash, timingSafeEqual } from "node:crypto";
import { cookies } from "next/headers";
import { NextResponse } from "next/server";
import { auth } from "@/lib/auth";
import { prisma } from "@/lib/prisma";
import { exchangeGitHubCode, fetchGitHubUser, saveGitHubUserAuthorization } from "@/lib/github/oauth";
import { githubAuthorizationFailure } from "@/lib/github/oauth-diagnostics";
import { logger } from "@/lib/logger";

export async function GET(request: Request) {
  const origin = process.env.GITHUB_APP_CALLBACK_URL;
  if (!origin) return new NextResponse("GitHub is not configured", { status: 503 });
  const redirect = (status: string) => {
    const url = new URL("/dashboard/github", origin);
    url.searchParams.set("github", status);
    const response = NextResponse.redirect(url);
    response.cookies.set("github-oauth", "", { path: "/api/v1/integrations/github/callback", maxAge: 0 });
    response.headers.set("Referrer-Policy", "no-referrer");
    return response;
  };
  const session = await auth();
  const url = new URL(request.url);
  const state = url.searchParams.get("state") ?? "";
  const code = url.searchParams.get("code") ?? "";
  const [cookieState, verifier] = ((await cookies()).get("github-oauth")?.value ?? "").split(".");
  if (!session?.user.id || !/^[A-Za-z0-9_-]{43}$/.test(state) || !cookieState || !verifier || !/^[A-Za-z0-9_-]{43}$/.test(cookieState) || !/^[A-Za-z0-9_-]{43}$/.test(verifier) || !timingSafeEqual(Buffer.from(state), Buffer.from(cookieState))) return redirect("invalid");
  const stateHash = createHash("sha256").update(state).digest("hex");
  const consumed = await prisma.gitHubConnectionAttempt.updateMany({ where: { stateHash, userId: session.user.id, flow: "USER_AUTHORIZATION", consumedAt: null, expiresAt: { gt: new Date() }, workspaceMember: { userId: session.user.id } }, data: { consumedAt: new Date() } });
  if (consumed.count !== 1) return redirect("invalid");
  let stage = "exchange_code";
  try {
    const tokens = await exchangeGitHubCode(code, verifier);
    stage = "fetch_user";
    const user = await fetchGitHubUser(tokens.access_token);
    stage = "save_authorization";
    await saveGitHubUserAuthorization(session.user.id, user, tokens, stateHash);
    return redirect("connected");
  } catch (error) {
    const failure = githubAuthorizationFailure(error);
    logger.error("GitHub authorization failed", { stage, ...failure });
    return redirect(stage === "save_authorization" && failure.category === "github_account_in_use" ? "account_in_use" : "failed");
  }
}
