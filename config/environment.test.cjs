/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const { selectEnvironment } = require("./environment.cjs");

test("selects development values for all prefixed settings", () => {
  const result = selectEnvironment({ APP_ENV: "development", DEV_DATABASE_URL: "local", PROD_DATABASE_URL: "remote", DEV_NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "dev-key", PROD_NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY: "prod-key", SHARED_VALUE: "shared" });
  assert.equal(result.values.DATABASE_URL, "local");
  assert.equal(result.values.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, "dev-key");
  assert.equal(result.values.SHARED_VALUE, "shared");
});

test("selects production values and preserves deployment-provided values", () => {
  const result = selectEnvironment({ APP_ENV: "production", DEV_DATABASE_URL: "local", PROD_DATABASE_URL: "remote", PROD_CLERK_SECRET_KEY: "file-key", CLERK_SECRET_KEY: "host-key" }, { CLERK_SECRET_KEY: "host-key" });
  assert.equal(result.values.DATABASE_URL, "remote");
  assert.equal(result.values.CLERK_SECRET_KEY, "host-key");
});

test("does not fall back to development-only values in production", () => {
  const result = selectEnvironment({ APP_ENV: "production", DEV_SECRET: "dev-only" });
  assert.equal(result.values.SECRET, undefined);
});

test("rejects an unknown mode", () => {
  assert.throws(() => selectEnvironment({ APP_ENV: "prod" }), /APP_ENV/);
});
