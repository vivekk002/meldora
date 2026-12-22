import type { Prisma } from "@prisma/client";

const MAX_ATTEMPTS = 50;
const HOUR_MS = 60 * 60 * 1000;

/** Reserve an email attempt while holding a workspace-specific database lock. */
export async function reserveInvitationEmail(tx: Prisma.TransactionClient, workspaceId: string) {
  // Preserve the previous invitation-based limit when a workspace first uses the new quota.
  await tx.$executeRaw`
    INSERT INTO "InvitationEmailQuota" ("workspaceId", "attempts")
    SELECT ${workspaceId}, ARRAY(
      SELECT "createdAt" FROM "Invitation"
      WHERE "workspaceId" = ${workspaceId}
        AND "createdAt" > timezone('UTC', clock_timestamp()) - INTERVAL '1 hour'
      ORDER BY "createdAt" DESC LIMIT 50
    )
    ON CONFLICT ("workspaceId") DO NOTHING
  `;
  const rows = await tx.$queryRaw<{ attempts: Date[]; now: Date }[]>`
    SELECT "attempts", timezone('UTC', clock_timestamp()) AS "now"
    FROM "InvitationEmailQuota"
    WHERE "workspaceId" = ${workspaceId}
    FOR UPDATE
  `;
  const { attempts, now } = rows[0];
  const recent = attempts.filter(time => time.getTime() > now.getTime() - HOUR_MS);
  const allowed = recent.length < MAX_ATTEMPTS;
  await tx.invitationEmailQuota.update({
    where: { workspaceId },
    data: { attempts: { set: allowed ? [...recent, now] : recent } },
  });
  return allowed;
}
