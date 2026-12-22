import "server-only";
import { prisma } from "@/lib/prisma";
import { projectPermissionScope } from "@/lib/active-project";
import { accessibleRepository } from "./access";

type Scope = { userId: string; workspaceId: string; projectId: string | null };
type Target = { kind: "task" | "decision"; id: string } | { kind: "export" };

/** Check each candidate mapping once and discard inaccessible repositories before returning metadata. */
export async function linkedPulls({ userId, workspaceId, projectId }: Scope, target?: Target, query?: string) {
  const work = { workspaceId, ...(projectId && { projectId }), project: { is: projectPermissionScope(userId, "view_work") } };
  const text = query?.trim();
  const number = text && /^(?:#)?\d+$/.test(text) ? Number(text.replace("#", "")) : null;
  const links = await prisma.gitHubPullRequestLink.findMany({
    where: {
      workspaceId,
      ...(target ? target.kind === "task" ? { task: { is: { ...work, id: target.id } } }
        : { decision: { is: { ...work, ...(target.kind === "decision" && { id: target.id }) } } }
        : { OR: [{ task: { is: work } }, { decision: { is: work } }] }),
      pullRequest: { repositoryMapping: { status: "ACTIVE" }, ...(text && { OR: [
        { title: { contains: text.replace(/[\\%_]/g, "\\$&"), mode: "insensitive" } },
        { htmlUrl: { equals: text, mode: "insensitive" } },
        ...(number && number <= 2147483647 ? [{ number }] : []),
      ] }) },
    },
    orderBy: [{ createdAt: "desc" }, { id: "asc" }],
    select: { decisionId: true, pullRequest: { select: {
      id: true, title: true, state: true, number: true, mergedAt: true, lastSyncedAt: true,
      repositoryMappingId: true, repositoryMapping: { select: { repository: { select: { githubRepositoryId: true } } } },
    } } },
  });
  const unique = new Map(links.map(({ pullRequest }) => [pullRequest.id, pullRequest]));
  const decisions = new Map<string, string[]>();
  if (target?.kind === "export") {
    for (const { decisionId, pullRequest } of links) {
      if (!decisionId) continue;
      const group = decisions.get(pullRequest.id) ?? [];
      group.push(decisionId);
      decisions.set(pullRequest.id, group);
    }
  }
  const ids = [...new Set(links.map(({ pullRequest }) => pullRequest.repositoryMapping.repository.githubRepositoryId))];
  const verified = new Map<string, string>();
  let unavailable = false;
  await Promise.all(ids.map(async (id) => {
    try {
      const access = await accessibleRepository(userId, workspaceId, id);
      if (access) verified.set(access.mapping.id, access.repository.full_name);
    } catch { unavailable = true; }
  }));
  return { unavailable, pulls: [...unique.values()].flatMap((row) => {
    const repository = verified.get(row.repositoryMappingId);
    if (!repository) return [];
    const repoId = row.repositoryMapping.repository.githubRepositoryId;
    return [{
      id: row.id, decisionIds: decisions.get(row.id), number: row.number, title: row.title, repository,
      state: row.mergedAt ? "merged" : row.state, syncedAt: row.lastSyncedAt.toISOString(),
      href: `/dashboard/github/${repoId}?pull=${row.number}`,
      url: `https://github.com/${repository}/pull/${row.number}`,
    }];
  }) };
}
