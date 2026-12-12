import { clerkMiddleware } from "@clerk/nextjs/server";
import { NextResponse } from "next/server";
import { isCanonicalHost, isLocalSeoAuditHost, isPrivateRoute } from "@/lib/seo";

export default clerkMiddleware((_auth, request) => {
  const response = NextResponse.next();
  if ((!isCanonicalHost(request.headers.get("host")) && !isLocalSeoAuditHost(request.headers.get("host"))) || isPrivateRoute(request.nextUrl.pathname)) {
    response.headers.set("X-Robots-Tag", "noindex, nofollow");
  }
  return response;
});

export const config = {
  matcher: [
    "/((?!_next|[^?]*\\.(?:html?|css|js(?!on)|jpe?g|webp|png|gif|svg|ttf|woff2?|ico|csv|docx?|xlsx?|zip|webmanifest)).*)",
    "/(api|trpc)(.*)",
  ],
};
