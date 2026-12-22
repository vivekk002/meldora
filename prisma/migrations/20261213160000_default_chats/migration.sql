BEGIN;
ALTER TABLE "Channel" ADD COLUMN "isDefault" BOOLEAN NOT NULL DEFAULT false;

-- Keep an existing public conversation as the default, preferring a channel
-- named general. Existing channel IDs, messages, and permissions stay intact.
WITH ranked AS (
  SELECT "id", ROW_NUMBER() OVER (
    PARTITION BY "workspaceId", "projectId"
    ORDER BY (lower("name") = 'general') DESC, "createdAt", "id"
  ) AS position
  FROM "Channel" WHERE "isPrivate" = false
)
UPDATE "Channel" c SET "isDefault" = true FROM ranked r
WHERE c."id" = r."id" AND r.position = 1;

INSERT INTO "Channel" ("id", "workspaceId", "projectId", "name", "description", "isPrivate", "isDefault")
SELECT 'default_chat_w_' || md5(w."id"), w."id", NULL, 'general', 'Open conversation for the workspace', false, true
FROM "Workspace" w
WHERE NOT EXISTS (SELECT 1 FROM "Channel" c WHERE c."workspaceId" = w."id" AND c."projectId" IS NULL AND c."isDefault");

INSERT INTO "Channel" ("id", "workspaceId", "projectId", "name", "description", "isPrivate", "isDefault")
SELECT 'default_chat_p_' || md5(p."id"), p."workspaceId", p."id", 'general', 'Open conversation for the project', false, true
FROM "Project" p
WHERE NOT EXISTS (SELECT 1 FROM "Channel" c WHERE c."workspaceId" = p."workspaceId" AND c."projectId" = p."id" AND c."isDefault");

CREATE UNIQUE INDEX "Channel_default_workspace_key" ON "Channel" ("workspaceId") WHERE "projectId" IS NULL AND "isDefault";
CREATE UNIQUE INDEX "Channel_default_project_key" ON "Channel" ("projectId") WHERE "projectId" IS NOT NULL AND "isDefault";
ALTER TABLE "Channel" ADD CONSTRAINT "Channel_default_is_public" CHECK (NOT "isDefault" OR NOT "isPrivate");
COMMIT;
