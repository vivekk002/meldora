/* eslint-disable @typescript-eslint/no-require-imports */
const assert = require("node:assert/strict");
const { spawnSync } = require("node:child_process");
const fs = require("node:fs");
const path = require("node:path");
const { randomBytes } = require("node:crypto");
const { loadApplicationEnvironment } = require("./environment.cjs");

const mode = loadApplicationEnvironment({ dev: true });
const db = new URL(process.env.DATABASE_URL);
if (mode !== "development" || !["localhost", "127.0.0.1", "[::1]"].includes(db.hostname)) {
  throw new Error("Migration test requires the local development database");
}
const windowsPsql = "C:\\Program Files\\PostgreSQL\\18\\bin\\psql.exe";
const psql = process.env.PSQL_PATH || (fs.existsSync(windowsPsql) ? windowsPsql : "psql");
const databaseName = `meldora_migration_test_${randomBytes(6).toString("hex")}`;
const env = { ...process.env, PGPASSWORD: decodeURIComponent(db.password) };
function run(database, args) {
  const result = spawnSync(psql, ["-X", "-q", "-v", "ON_ERROR_STOP=1", "-h", db.hostname, "-p", db.port || "5432", "-U", decodeURIComponent(db.username), "-d", database, ...args], { env, encoding: "utf8" });
  if (result.error) throw result.error;
  if (result.status !== 0) throw new Error(result.stderr || "psql failed");
  return result.stdout.trim();
}

let created = false;
try {
  run("postgres", ["-c", `CREATE DATABASE "${databaseName}"`]);
  created = true;
  const root = path.join(process.cwd(), "prisma", "migrations");
  const names = fs.readdirSync(root, { withFileTypes: true }).filter((entry) => entry.isDirectory()).map((entry) => entry.name).sort();
  const migration = "20261213120000_project_foundation";
  assert.ok(names.includes(migration));
  for (const name of names.filter((name) => name < migration)) run(databaseName, ["-f", path.join(root, name, "migration.sql")]);
  run(databaseName, ["-c", `
    INSERT INTO "User" ("id", "email", "updatedAt") VALUES ('u1', 'u1@example.test', now()), ('u2', 'u2@example.test', now()), ('u3', 'u3@example.test', now());
    INSERT INTO "Workspace" ("id", "name", "updatedAt") VALUES ('w1', 'Workspace 1', now()), ('w2', 'Workspace 2', now());
    INSERT INTO "WorkspaceMember" ("id", "userId", "workspaceId", "role") VALUES ('m1', 'u1', 'w1', 'ADMIN'), ('m2', 'u2', 'w1', 'VIEWER'), ('m3', 'u3', 'w1', 'MEMBER');
    INSERT INTO "Task" ("id", "title", "creatorId", "workspaceId", "updatedAt") VALUES ('t1', 'Task', 'u1', 'w1', now());
    INSERT INTO "Document" ("id", "title", "content", "authorId", "workspaceId", "updatedAt") VALUES ('d1', 'Document', '', 'u1', 'w1', now());
    INSERT INTO "Decision" ("id", "title", "creatorId", "workspaceId", "updatedAt") VALUES ('dec1', 'Decision', 'u1', 'w1', now());
    INSERT INTO "Channel" ("id", "name", "workspaceId") VALUES ('c1', 'general', 'w1');
    INSERT INTO "Message" ("id", "content", "authorId", "channelId", "updatedAt") VALUES ('msg1', 'Hello', 'u1', 'c1', now());
  `]);
  run(databaseName, ["-f", path.join(root, migration, "migration.sql")]);
  const checks = run(databaseName, ["-t", "-A", "-c", `
    SELECT
      (SELECT count(*) FROM "Project" WHERE "isDefault") = 2
      AND (SELECT count(*) FROM "ProjectRole") = 6
      AND (SELECT count(*) FROM "ProjectMember") = 3
      AND EXISTS (SELECT 1 FROM "ProjectMember" pm JOIN "ProjectRole" r ON r.id = pm."roleId" WHERE pm."userId" = 'u2' AND r.name = 'Viewer' AND NOT ('manage_tasks' = ANY(r.permissions)))
      AND EXISTS (SELECT 1 FROM "Task" t JOIN "Project" p ON p.id = t."projectId" WHERE t.id = 't1' AND p."workspaceId" = 'w1')
      AND EXISTS (SELECT 1 FROM "Document" d JOIN "Project" p ON p.id = d."projectId" WHERE d.id = 'd1' AND p."workspaceId" = 'w1')
      AND EXISTS (SELECT 1 FROM "Decision" d JOIN "Project" p ON p.id = d."projectId" WHERE d.id = 'dec1' AND p."workspaceId" = 'w1')
      AND EXISTS (SELECT 1 FROM "Channel" c JOIN "Message" m ON m."channelId" = c.id WHERE c.id = 'c1' AND c."projectId" IS NULL AND m.id = 'msg1');
  `]);
  assert.equal(checks, "t", "Existing work, roles, membership and chat must be preserved");
  const defaultChatMigration = "20261213160000_default_chats";
  for (const name of names.filter((name) => name > migration && name < defaultChatMigration)) run(databaseName, ["-f", path.join(root, name, "migration.sql")]);
  run(databaseName, ["-c", `INSERT INTO "Channel" ("id", "name", "workspaceId", "projectId") VALUES ('existing-project-chat', 'design', 'w1', 'default_project_' || md5('w1')); INSERT INTO "Message" ("id", "content", "authorId", "channelId", "updatedAt") VALUES ('project-msg', 'Preserve', 'u1', 'existing-project-chat', now());`]);
  run(databaseName, ["-f", path.join(root, defaultChatMigration, "migration.sql")]);
  const chatChecks = run(databaseName, ["-t", "-A", "-c", `SELECT (SELECT count(*) FROM "Channel" WHERE "projectId" IS NULL AND "isDefault") = 2 AND (SELECT count(*) FROM "Channel" WHERE "projectId" IS NOT NULL AND "isDefault") = 2 AND EXISTS (SELECT 1 FROM "Channel" c JOIN "Message" m ON m."channelId" = c.id WHERE c.id = 'c1' AND c."isDefault" AND m.id = 'msg1') AND EXISTS (SELECT 1 FROM "Channel" c JOIN "Message" m ON m."channelId" = c.id WHERE c.id = 'existing-project-chat' AND c."isDefault" AND m.id = 'project-msg')`]);
  assert.equal(chatChecks, "t", "Default chats must retain existing conversations and create missing ones");
  for (const name of names.filter((name) => name > defaultChatMigration)) run(databaseName, ["-f", path.join(root, name, "migration.sql")]);
  const testUrl = new URL(process.env.DATABASE_URL);
  testUrl.pathname = `/${databaseName}`;
  const integration = spawnSync(process.execPath, [path.join(process.cwd(), "node_modules", "vitest", "vitest.mjs"), "run", "config/project-database.test.ts", "config/github-disconnect-database.test.ts", "config/project-isolation-database.test.ts"], {
    cwd: process.cwd(),
    env: { ...process.env, DATABASE_URL: testUrl.toString(), DIRECT_URL: testUrl.toString(), PROJECT_INTEGRATION_TEST: "1" },
    encoding: "utf8",
  });
  if (integration.error) throw integration.error;
  if (integration.status !== 0) throw new Error(`Project database tests failed:\n${integration.stdout}\n${integration.stderr}`);
  console.log("Project management database tests passed.");
  run(databaseName, ["-c", `DO $$ BEGIN
    BEGIN UPDATE "Task" SET "projectId" = (SELECT id FROM "Project" WHERE "workspaceId" = 'w2') WHERE id = 't1';
      RAISE EXCEPTION 'cross-workspace project assignment was accepted';
    EXCEPTION WHEN foreign_key_violation THEN NULL; END;
  END $$`]);
  run(databaseName, ["-c", `DELETE FROM "Workspace" WHERE id = 'w1'`]);
  const after = run(databaseName, ["-t", "-A", "-c", `SELECT (SELECT count(*) FROM "Project" WHERE "workspaceId" = 'w1') = 0 AND (SELECT count(*) FROM "Task" WHERE id = 't1') = 0`]);
  assert.equal(after, "t", "Workspace deletion must still remove its owned data");
  console.log("Project migration preserved existing data and workspace boundaries.");
} finally {
  if (created) run("postgres", ["-c", `DROP DATABASE "${databaseName}"`]);
}
