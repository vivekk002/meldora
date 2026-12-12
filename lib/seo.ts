const DEFAULT_SITE_URL = "https://meldora.site";

export function getSiteUrl(): URL {
  const url = new URL(process.env.SITE_URL || DEFAULT_SITE_URL);
  if (!["http:", "https:"].includes(url.protocol) || url.username || url.password || url.pathname !== "/" || url.search || url.hash) {
    throw new Error("SITE_URL must be an HTTP(S) origin without a path, query, or credentials");
  }
  return url;
}

export function isCanonicalHost(host: string | null): boolean {
  if (!host) return false;
  try {
    return new URL(`http://${host}`).host.toLowerCase() === getSiteUrl().host.toLowerCase();
  } catch {
    return false;
  }
}

export function isLocalSeoAuditHost(host: string | null): boolean {
  return process.env.LOCAL_SEO_AUDIT === "1" && host?.toLowerCase() === "localhost:3001";
}

export function isPrivateRoute(pathname: string): boolean {
  return ["/dashboard", "/api", "/trpc", "/login", "/signup", "/invite", "/auth", "/sso-callback"].some(
    (path) => pathname === path || pathname.startsWith(`${path}/`),
  );
}
