// Server only. Never include provider responses, credentials or invitation URLs in logs.
function emailConfig() {
  const key = process.env.RESEND_API_KEY?.trim();
  const from = process.env.RESEND_FROM?.trim();
  if (!key || !from || !process.env.EMAIL_BASE_URL || process.env.EMAIL_ENABLED !== "true") return null;
  try {
    const url = new URL(process.env.EMAIL_BASE_URL);
    if (url.protocol !== "https:" || url.username || url.password || url.pathname !== "/" || url.search || url.hash) return null;
    return { key, from, origin: url.origin };
  } catch { return null; }
}

async function deliver(config, id, to, subject, text) {
  try {
    const result = await fetch("https://api.resend.com/emails", {
      method: "POST", redirect: "error", signal: AbortSignal.timeout(7000),
      headers: { Authorization: "Bearer " + config.key, "Content-Type": "application/json", "Idempotency-Key": id },
      body: JSON.stringify({ from: config.from, to: [to], subject, text }),
    });
    if (result.ok && (await result.json()).id) return "accepted";
  } catch { /* A timeout can mean the provider accepted the request. */ }
  return "unconfirmed";
}

async function sendInvitation(invitation) {
  const config = emailConfig();
  if (!config) return "disabled";
  const url = config.origin + "/invite/" + invitation.token;
  return deliver(config, "invitation/" + invitation.id, invitation.email, "You’re invited to a Meldora workspace",
    "A workspace admin invited you to join their team on Meldora. Open the invitation to review the workspace and your access. Sign in with this email address.\n\n" +
    url + "\n\nThis link expires in seven days. If you weren’t expecting an invitation, you can ignore this email.");
}

// Claim one reminder at a time. Competing servers share a unique delivery key and retry lease.
async function claimReview(db) {
  const rows = await db.$queryRaw`
    WITH today AS (SELECT (CURRENT_TIMESTAMP AT TIME ZONE 'UTC')::date AS day),
    eligible AS (
      SELECT d.id, d."ownerId", d."reviewDate", u.email,
        CASE WHEN d."reviewDate" <= today.day THEN 'due' ELSE 'upcoming' END AS stage
      FROM "Decision" d CROSS JOIN today
      JOIN "User" u ON u.id = d."ownerId"
      JOIN "WorkspaceMember" m ON m."workspaceId" = d."workspaceId" AND m."userId" = d."ownerId"
      JOIN "Project" p ON p.id = d."projectId" AND p."workspaceId" = d."workspaceId"
      LEFT JOIN "ProjectMember" pm ON pm."projectId" = p.id AND pm."workspaceId" = p."workspaceId" AND pm."userId" = m."userId"
      LEFT JOIN "ProjectRole" r ON r.id = pm."roleId" AND r."projectId" = p.id AND r."workspaceId" = p."workspaceId"
      WHERE d.status = 'DECIDED' AND d."reviewDate" <= today.day + 7
        AND (m.role = 'ADMIN' OR 'view_work' = ANY(r.permissions))
    ), candidate AS (
      SELECT e.* FROM eligible e LEFT JOIN "DecisionReviewDelivery" s
        ON s."decisionId" = e.id AND s."ownerId" = e."ownerId" AND s."reviewDate" = e."reviewDate" AND s.stage = e.stage
      WHERE s."sentAt" IS NULL AND (s."attemptedAt" IS NULL OR s."attemptedAt" < NOW() - INTERVAL '1 hour')
      ORDER BY e."reviewDate", e.id LIMIT 1
    ), claimed AS (
      INSERT INTO "DecisionReviewDelivery" ("decisionId", "ownerId", "reviewDate", stage)
      SELECT id, "ownerId", "reviewDate", stage FROM candidate
      ON CONFLICT ("decisionId","ownerId","reviewDate",stage) DO UPDATE SET "attemptedAt" = NOW()
        WHERE "DecisionReviewDelivery"."sentAt" IS NULL AND "DecisionReviewDelivery"."attemptedAt" < NOW() - INTERVAL '1 hour'
      RETURNING "decisionId"
    )
    SELECT c.* FROM candidate c JOIN claimed ON c.id = claimed."decisionId"`;
  return rows[0];
}

async function sendNextReview(db) {
  const config = emailConfig();
  if (!config) return false;
  const row = await claimReview(db);
  if (!row) return false;
  const { id, ownerId, reviewDate, stage, email } = row;
  const date = reviewDate.toISOString().slice(0, 10);
  const subject = stage === "due" ? "A Meldora decision is due for review" : "A Meldora decision review is coming up";
  const url = config.origin + "/dashboard/decisions?decision=" + encodeURIComponent(id);
  const status = await deliver(config, ["review", id, ownerId, date, stage].join("/"), email, subject,
    "You own a decision scheduled for review on " + date + ". Open it to check the reasoning, confirm the review or change the date.\n\n" + url);
  if (status !== "accepted") {
    console.warn("Review email unconfirmed. Will retry after the delivery lease expires.");
    return false;
  }
  await db.decisionReviewDelivery.update({
    where: { decisionId_ownerId_reviewDate_stage: { decisionId: id, ownerId, reviewDate, stage } },
    data: { sentAt: new Date() },
  });
  return true;
}

function startReviewEmails(db) {
  if (!emailConfig()) return;
  let running, stopped = false;
  async function tick() {
    for (let i = 0; !stopped && i < 50; i++) {
      if (!await sendNextReview(db)) break;
      await new Promise(resolve => setTimeout(resolve, 1000));
    }
  }
  function run() {
    if (stopped || running) return;
    running = tick().catch(() => console.warn("Decision email check failed.")).finally(() => { running = null; });
  }
  const timer = setInterval(run, 10 * 60 * 1000);
  timer.unref();
  run();
  return { close: async () => { stopped = true; clearInterval(timer); await running; } };
}

module.exports = { sendInvitation, sendNextReview, startReviewEmails };
