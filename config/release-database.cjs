/* eslint-disable @typescript-eslint/no-require-imports */
const { readFileSync, readdirSync } = require("node:fs");
const { join } = require("node:path");
const { createHash } = require("node:crypto");
const { PrismaClient } = require("@prisma/client");
const { selectEnvironment } = require("./environment.cjs");

function migrationHistory(root, rows) {
  const local = readdirSync(root, { withFileTypes: true }).filter(entry => entry.isDirectory()).map(entry => entry.name).sort();
  const pending = [], changed = [], failed = [], unexpected = [];
  const applied = new Set();
  for (const row of rows) {
    const name = row.migration_name;
    if (!local.includes(name) || applied.has(name)) {
      unexpected.push(name);
      continue;
    }
    if (!row.finished_at) {
      failed.push(name);
      continue;
    }
    applied.add(name);
    const source = readFileSync(join(root, name, "migration.sql"));
    const match = createHash("sha256").update(source).digest("hex") === row.checksum;
    if (!match) changed.push(name);
  }
  for (const name of local) {
    if (!applied.has(name) && !failed.includes(name)) pending.push(name);
  }
  return { applied: applied.size, pending, changed, failed, unexpectedCount: unexpected.length };
}

async function checkDatabase() {
  const { values, mode } = selectEnvironment({ NODE_ENV: "production", ...process.env }, process.env);
  const direct = new URL(values.DIRECT_URL);
  const runtime = new URL(values.DATABASE_URL);
  if (!["postgresql:", "postgres:"].includes(direct.protocol) || direct.pathname.length < 2 ||
      direct.pathname !== runtime.pathname ||
      (mode === "production" && [direct, runtime].some(url => ["localhost","127.0.0.1","[::1]"].includes(url.hostname)))) {
    throw new Error("Database targets require review");
  }
  if (direct.hostname.endsWith(".neon.tech") || runtime.hostname.endsWith(".neon.tech")) {
    if (direct.hostname !== runtime.hostname.replace("-pooler.", ".") ||
        [direct, runtime].some(url => !["require","verify-full","verify-ca"].includes(url.searchParams.get("sslmode")))) {
      throw new Error("Check Neon targets and TLS");
    }
  }
  const db = new PrismaClient({ datasourceUrl: direct.href, log: [] });
  try {
    const rows = await db.$transaction(async tx => {
      await tx.$executeRaw`SET TRANSACTION READ ONLY`;
      return tx.$queryRaw`SELECT migration_name, finished_at, checksum FROM "_prisma_migrations" WHERE rolled_back_at IS NULL`;
    }, { timeout: 15000 });
    const report = migrationHistory(join(__dirname, "..", "prisma", "migrations"), rows);
    console.log("Migration history", report);
    if (report.changed.length || report.failed.length || report.unexpectedCount) {
      console.error("Review migration history before applying changes.");
      process.exitCode = 1;
    } else if (report.pending.length) {
      console.error("Pending migrations require review before rollout.");
      process.exitCode = 2;
    }
  } finally {
    await db.$disconnect();
  }
}

if (require.main === module) {
  checkDatabase().catch(() => {
    console.error("Could not verify migration history. Check database targets, TLS, connectivity and read permissions.");
    process.exitCode = 1;
  });
}
module.exports = { migrationHistory };
