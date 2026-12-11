import "server-only";
import { prisma } from "@/lib/prisma";
import { getGitHubUserAccessToken } from "./oauth";
import { getUserGitHubInstallations, getUserInstallationRepositories } from "./api";

/** Verify both local workspace access and the user's current GitHub access. */
export async function accessibleRepository(userId: string, workspaceId: string, githubRepositoryId: string) {
  const mapping = await prisma.workspaceGitHubRepository.findFirst({
    where: { workspaceId, status: "ACTIVE", repository: { githubRepositoryId }, connection: { status: "CONNECTED", installation: { suspendedAt: null } }, workspace: { members: { some: { userId } } } },
    include: { repository: true, connection: { include: { installation: true } } },
  });
  const authorization = await prisma.gitHubUserAuthorization.findUnique({ where: { userId } });
  if (!mapping || !authorization || authorization.revokedAt) return null;
  const token = await getGitHubUserAccessToken(authorization);
  const installationId = mapping.connection.installation.githubInstallationId;
  const installation = (await getUserGitHubInstallations(token)).find((item) => String(item.id) === installationId && !item.suspended_at);
  if (!installation) return null;
  const repository = (await getUserInstallationRepositories(token, installationId)).find((item) => String(item.id) === githubRepositoryId);
  if (!repository) return null;
  const current = await prisma.workspaceGitHubRepository.findFirst({ where: { id: mapping.id, workspaceId, status: "ACTIVE", connection: { status: "CONNECTED", installation: { suspendedAt: null } }, workspace: { members: { some: { userId } } } }, select: { id: true } });
  if (!current) return null;
  return { mapping, repository, token };
}
