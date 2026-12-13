import { describe, expect, it } from "vitest";
import { githubAuthorizationFailure } from "@/lib/github/oauth-diagnostics";

describe("GitHub authorization diagnostics", () => {
  it("classifies known configuration failures", () => {
    expect(githubAuthorizationFailure(new Error("GITHUB_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key"))).toEqual({ category: "invalid_encryption_key" });
    expect(githubAuthorizationFailure(new Error("GitHub rejected the app credentials"))).toEqual({ category: "github_client_credentials" });
  });

  it("logs Prisma codes but never arbitrary error messages or codes", () => {
    expect(githubAuthorizationFailure(Object.assign(new Error("secret token"), { code: "P2021" }))).toEqual({ category: "database_error", code: "P2021" });
    expect(githubAuthorizationFailure(Object.assign(new Error("secret token"), { code: "secret token" }))).toEqual({ category: "unknown" });
  });
});
