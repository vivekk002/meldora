/* eslint-disable @typescript-eslint/no-require-imports */
const { test } = require("node:test");
const assert = require("node:assert/strict");
const fs = require("node:fs");
const os = require("node:os");
const path = require("node:path");
const { loadApplicationEnvironment } = require("./environment.cjs");
const { resetEnv, loadEnvConfig } = require("@next/env");

test("selected settings survive Next.js environment reloads", () => {
  const previousCwd = process.cwd();
  const directory = fs.mkdtempSync(path.join(os.tmpdir(), "meldora-env-test-"));
  const filename = path.join(directory, ".env");
  try {
    fs.writeFileSync(filename, 'APP_ENV="development"\nDEV_NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY="test-public"\nDEV_CLERK_SECRET_KEY="test-secret"\nDEV_DATABASE_URL="test-database"\n');
    process.chdir(directory);
    delete process.env.APP_ENV;
    delete process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY;
    delete process.env.CLERK_SECRET_KEY;
    delete process.env.DATABASE_URL;
    loadApplicationEnvironment({ dev: true });
    resetEnv();
    loadEnvConfig(directory, true, console, true);
    assert.equal(process.env.NEXT_PUBLIC_CLERK_PUBLISHABLE_KEY, "test-public");
    assert.equal(process.env.CLERK_SECRET_KEY, "test-secret");
    assert.equal(process.env.DATABASE_URL, "test-database");
  } finally {
    process.chdir(previousCwd);
    fs.unlinkSync(filename);
    fs.rmdirSync(directory);
  }
});
