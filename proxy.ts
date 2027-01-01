import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { isCanonicalHost, isLocalSeoAuditHost, isPrivateRoute } from "@/lib/seo";
import { safeSharedWorkPath } from "@/lib/safe-work-return";

export default clerkMiddleware((_auth, request) => {
  const requestHeaders = new Headers(request.headers);
  const returnPath = safeSharedWorkPath(`${request.nextUrl.pathname}${request.nextUrl.search}`);
  if (returnPath) requestHeaders.set("x-meldora-work-return", returnPath);
  else requestHeaders.delete("x-meldora-work-return");
  const response = NextResponse.next({ request: { headers: requestHeaders } });
  if ((!isCanonicalHost(request.headers.get("host")) && !isLocalSeoAuditHost(request.headers.get("host"))) || isPrivateRoute(request.nextUrl.pathname)) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return response;
});

export const config = {
  matcher: [
    "/((?!_next|robots\\.txt$|sitemap\\.xml$|opengraph-image$|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
