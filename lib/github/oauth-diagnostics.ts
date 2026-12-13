// Only fixed categories and validated error codes may be logged. Errors can
// contain tokens, URLs, or database data, so never log their raw contents.
export function githubAuthorizationFailure(error: unknown): { category: string; code?: string } {
  if (error instanceof Error) {
    const categories: Record<string, string> = {
      "GitHub rejected the app credentials": "github_client_credentials",
      "GitHub rejected the authorization code": "github_authorization_code",
      "GitHub rejected the callback URL": "github_callback_url",
      "GitHub authorization was denied or expired": "github_authorization_denied_or_expired",
      "GITHUB_TOKEN_ENCRYPTION_KEY must be a base64-encoded 32-byte key": "invalid_encryption_key",
      "GitHub authorization was cancelled or expired": "attempt_cancelled_or_expired",
      "Disconnect the current GitHub account before switching accounts": "different_account_connected",
      "GitHub App OAuth settings are not configured": "missing_oauth_configuration",
    };
    if (categories[error.message]) return { category: categories[error.message] };
    const code = "code" in error ? error.code : undefined;
    const meta = "meta" in error && typeof error.meta === "object" && error.meta !== null ? error.meta : null;
    const target = meta && "target" in meta ? meta.target : undefined;
    if (code === "P2002" && (Array.isArray(target) && target.length === 1 && target[0] === "githubUserId" || target === "GitHubUserAuthorization_githubUserId_key")) {
      return { category: "github_account_in_use", code };
    }
    if (typeof code === "string" && /^P\d{4}$/.test(code)) return { category: "database_error", code };
  }
  return { category: "unknown" };
}
