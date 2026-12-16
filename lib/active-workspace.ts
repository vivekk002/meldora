import "server-only";

import { cache } from "react";
import { cookies } from "next/headers";
import { prisma } from "@/lib/prisma";

export const ACTIVE_WORKSPACE_COOKIE = "meldora-workspace";

const resolveActiveWorkspace = cache(async (userId: string, selectedId: string | undefined) => {
  if (selectedId && selectedId.length <= 128) {
    const selected = await prisma.workspaceMember.findUnique({
      where: { userId_workspaceId: { userId, workspaceId: selectedId } },
      include: { workspace: true },
    });
    if (selected) return selected;
  }
  return prisma.workspaceMember.findFirst({
    where: { userId }, include: { workspace: true },
    orderBy: [{ joinedAt: "asc" }, { id: "asc" }],
  });
});

/** Cookie is a preference only: always resolve it against current membership. */
export async function getActiveWorkspace(userId: string) {
  const selectedId = (await cookies()).get(ACTIVE_WORKSPACE_COOKIE)?.value;
  return resolveActiveWorkspace(userId, selectedId);
}
