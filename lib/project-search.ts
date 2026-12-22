import "server-only";
import { Prisma } from "@prisma/client";
import { prisma } from "@/lib/prisma";

export type SearchHit = {
  id: string;
  type: "Decision" | "Task" | "Document" | "Message";
  title: string;
  excerpt: string;
  project: string;
  projectId: string | null;
  channelId: string | null;
};

type Options = {
  userId: string;
  workspaceId: string;
  projectId: string | null;
  query: string;
  skip?: number;
  take?: number;
  mode?: "suggestions" | "decisions";
};

/** Keep authorization and matching in the same database snapshot, before ranking or pagination. */
export async function searchProjectWork({ userId, workspaceId, projectId, query, skip = 0, take = 21, mode }: Options) {
  const restrict = projectId ? Prisma.sql`AND p.id = ${projectId}` : Prisma.empty;
  const otherWork = mode === "decisions" ? Prisma.empty : Prisma.sql`
    UNION ALL
    SELECT t.id, 'Task', t.title, coalesce(t.description, ''), p.name, p.id, NULL, t."updatedAt"
      FROM "Task" t JOIN accessible p ON t."projectId" = p.id AND p.work
      WHERE t."workspaceId" = ${workspaceId}
    UNION ALL
    SELECT d.id, 'Document', d.title, regexp_replace(d.content, '<[^>]*>', ' ', 'g'), p.name, p.id, NULL, d."updatedAt"
      FROM "Document" d JOIN accessible p ON d."projectId" = p.id AND p.work
      WHERE d."workspaceId" = ${workspaceId}`;
  const messages = mode ? Prisma.empty : Prisma.sql`
    UNION ALL
    SELECT m.id, 'Message', '#' || c.name, m.content, coalesce(p.name, 'Workspace'), p.id, c.id, m."updatedAt"
      FROM "Message" m JOIN "Channel" c ON c.id = m."channelId"
      LEFT JOIN accessible p ON p.id = c."projectId"
      WHERE c."workspaceId" = ${workspaceId} AND NOT c."isPrivate"
      AND (p.chat ${projectId ? Prisma.empty : Prisma.sql`OR (c."projectId" IS NULL AND EXISTS (SELECT 1 FROM membership))`})`;
  return prisma.$queryRaw<SearchHit[]>`
    WITH membership AS (
      SELECT role FROM "WorkspaceMember" WHERE "userId" = ${userId} AND "workspaceId" = ${workspaceId}
    ), accessible AS (
      SELECT p.id, p.name, (wm.role = 'ADMIN' OR 'view_work' = ANY(r.permissions)) AS work,
        (wm.role = 'ADMIN' OR 'view_chat' = ANY(r.permissions)) AS chat
      FROM "Project" p CROSS JOIN membership wm
      LEFT JOIN "ProjectMember" pm ON pm."projectId" = p.id AND pm."workspaceId" = p."workspaceId" AND pm."userId" = ${userId}
      LEFT JOIN "ProjectRole" r ON r.id = pm."roleId" AND r."projectId" = p.id AND r."workspaceId" = p."workspaceId"
      WHERE p."workspaceId" = ${workspaceId} ${restrict}
    ), records(id, type, title, body, project, "projectId", "channelId", modified) AS (
      SELECT d.id, 'Decision'::text, d.title, concat_ws(' ', d.question, d.context, array_to_string(d.alternatives, ' '), d.outcome, d.rationale),
        p.name, p.id, NULL::text, d."updatedAt"
      FROM "Decision" d JOIN accessible p ON d."projectId" = p.id AND p.work
      WHERE d."workspaceId" = ${workspaceId}
      ${otherWork}
      ${messages}
    ), matches AS (
      -- Bound vector size even for a 2 MB document of unique identifiers.
      -- Literal matches still cover the entire document.
      SELECT *, plainto_tsquery('simple', ${query}) AS terms,
        to_tsvector('simple', title || ' ' || left(body, 100000)) AS words,
        strpos(lower(title), lower(${query})) AS titlepos,
        strpos(lower(body), lower(${query})) AS bodypos
      FROM records
    )
    SELECT id, type, title, project, "projectId", "channelId",
      CASE WHEN bodypos > 0 THEN substr(body, greatest(1, bodypos - 65), 205)
        ELSE left(ts_headline('simple',body,terms,'StartSel="",StopSel="",MaxWords=30,MinWords=12'),205) END AS excerpt
    FROM matches
    WHERE titlepos > 0 OR bodypos > 0 OR words @@ terms
      OR (length(body) > 100000 AND numnode(terms) > 0 AND NOT EXISTS (
        SELECT 1 FROM unnest(tsvector_to_array(to_tsvector('simple', ${query}))) AS token(word)
        WHERE strpos(lower(title || ' ' || body), token.word) = 0
      ))
    ORDER BY (titlepos = 1) DESC, (titlepos > 0) DESC, ts_rank(words, terms) DESC, modified DESC, type, id
    LIMIT ${take} OFFSET ${skip}`;
}

export function searchHref(hit: SearchHit) {
  if (hit.type === "Message") {
    const params = new URLSearchParams({ channel: hit.channelId! });
    if (hit.projectId) { params.set("scope", "project"); params.set("project", hit.projectId); }
    return `/dashboard/chat?${params}`;
  }
  if (hit.type === "Document") return `/dashboard/documents/${encodeURIComponent(hit.id)}`;
  const kind = hit.type.toLowerCase();
  return `/dashboard/${kind}s?${kind}=${encodeURIComponent(hit.id)}`;
}
