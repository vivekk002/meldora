/* eslint-disable @typescript-eslint/no-require-imports */
const { createPrivateKey } = require("node:crypto");
const { selectEnvironment } = require("./environment.cjs");
const { clamavEndpoint } = require("./clamav-endpoint.cjs");

function releaseIssues(input) {
  const { values: env } = selectEnvironment({ NODE_ENV: "production", ...input }, input);
  const issues = [];
  const check = (valid, key) => { if (!valid) issues.push(key); };
  const url = value => { try { return new URL(value); } catch { return null; } };
  const publicHost = host => host && !/^(localhost\.?|127\..*|0\.0\.0\.0|\[::1\])$/i.test(host);
  const site = url(env.SITE_URL);
  check((env.APP_ENV || env.NODE_ENV) === "production", "APP_ENV");
  check(site?.protocol === "https:" && publicHost(site.hostname) && site.href === site.origin + "/", "SITE_URL");
  const origins = env.REALTIME_ALLOWED_ORIGINS?.split(",").map(value => value.trim()) ?? [];
  check(origins.includes(site?.origin) && origins.every(value => url(value)?.protocol === "https:" && url(value).origin === value), "REALTIME_ALLOWED_ORIGINS");
  for (const name of ["DATABASE_URL", "DIRECT_URL"]) {
    const db = url(env[name]);
    check(["postgres:", "postgresql:"].includes(db?.protocol) && publicHost(db.hostname) && db.pathname.length > 1, name);
  }
  check(env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY?.startsWith("pk_live_"), "NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY");
  check(env.CLERK_SECRET_KEY?.startsWith("sk_live_"), "CLERK_SECRET_KEY");
  check(/^[a-z0-9-]{1,100}$/i.test(env.GITHUB_APP_SLUG || ""), "GITHUB_APP_SLUG");
  for (const key of ["GITHUB_APP_CLIENT_ID", "GITHUB_APP_CLIENT_SECRET", "GITHUB_WEBHOOK_SECRET"]) check(env[key]?.trim(), key);
  check(/^\d+$/.test(env.GITHUB_APP_ID || ""), "GITHUB_APP_ID");
  check(site && env.GITHUB_APP_CALLBACK_URL === site.origin + "/api/v1/integrations/github/callback", "GITHUB_APP_CALLBACK_URL");
  const tokenKey = Buffer.from(env.GITHUB_TOKEN_ENCRYPTION_KEY || "", "base64");
  check(tokenKey.length === 32 && tokenKey.toString("base64") === env.GITHUB_TOKEN_ENCRYPTION_KEY, "GITHUB_TOKEN_ENCRYPTION_KEY");
  try {
    const key = createPrivateKey(Buffer.from(env.GITHUB_APP_PRIVATE_KEY_BASE64 || "", "base64"));
    check(key.asymmetricKeyType === "rsa", "GITHUB_APP_PRIVATE_KEY_BASE64");
  } catch { issues.push("GITHUB_APP_PRIVATE_KEY_BASE64"); }
  check(env.EMAIL_ENABLED === "true", "EMAIL_ENABLED");
  check(env.RESEND_API_KEY?.startsWith("re_"), "RESEND_API_KEY");
  check(/^[^<>\r\n]*<[^<>\s@]+@[^<>\s@]+>$|^[^<>\s@]+@[^<>\s@]+$/.test(env.RESEND_FROM || ""), "RESEND_FROM");
  check(site && url(env.EMAIL_BASE_URL)?.href === site.origin + "/", "EMAIL_BASE_URL");
  check(env.UPLOAD_SCAN_REQUIRED === "true", "UPLOAD_SCAN_REQUIRED");
  check(Boolean(clamavEndpoint(env)), "CLAMAV_SOCKET or CLAMAV_PORT / CLAMAV_HOST");
  for (const name of Object.keys(env)) {
    if (/^NEXT_PUBLIC_(?:.*_)?(?:SECRET|PRIVATE_KEY|RESEND_API_KEY|DATABASE_URL|DIRECT_URL|ENCRYPTION_KEY)(?:_|$)/.test(name) && env[name]) issues.push("Remove public secret variable " + name);
  }
  return issues;
}

if (require.main === module) {
  const issues = releaseIssues(process.env);
  if (issues.length) {
    console.error("Production settings missing or invalid (values hidden):\n" + issues.join("\n"));
    process.exitCode = 1;
  } else {
    console.log("Production configuration checks passed. Provider access and deployment still require verification.");
  }
}
module.exports = { releaseIssues };
