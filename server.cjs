/* eslint-disable @typescript-eslint/no-require-imports -- The custom server runs as CommonJS. */
const { createServer } = require("node:http");
const { loadApplicationEnvironment } = require("./config/environment.cjs");

const dev = process.argv.includes("--dev");
const seoAudit = process.argv.includes("--seo-audit");
process.env.NODE_ENV = dev ? "development" : "production";
process.env.LOCAL_SEO_AUDIT = seoAudit ? "1" : "0";
loadApplicationEnvironment({ dev });

const next = require("next");
const { attachRealtime } = require("./realtime/server.cjs");
const { startGitHubRecovery } = require("./realtime/github-recovery.cjs");

const hostname = seoAudit ? "localhost" : "0.0.0.0";
const port = seoAudit ? 3001 : Number(process.env.PORT || 3000);
// Keep Next's automatic upgrade listener separate: the shared HTTP server also
// carries Socket.IO, whose upgrades must not be handled a second time by Next.
const nextUpgradeServer = createServer();
const app = next({ dev, hostname, port, httpServer: nextUpgradeServer });
const handle = app.getRequestHandler();
const server = createServer((request, response) => handle(request, response));
const realtime = attachRealtime(server);
const { startReviewEmails } = require("./realtime/email.cjs");
let reviewEmails;
let githubRecovery;
const errorType = error => error instanceof Error && /^[A-Za-z][A-Za-z0-9]{0,63}$/.test(error.name) ? error.name : "UnknownError";

async function start() {
  await app.prepare();
  server.on("upgrade", (request, socket, head) => {
    if (!request.url?.startsWith("/socket.io/")) nextUpgradeServer.emit("upgrade", request, socket, head);
  });
  server.listen(port, hostname, () => {
    console.log(`Meldora listening at http://${hostname}:${port} (${dev ? "development" : "production"})`);
    if (seoAudit) console.log("Local SEO audit mode: public pages are indexable only on localhost:3001.");
    if (!seoAudit) reviewEmails = startReviewEmails(globalThis.prisma);
    githubRecovery = startGitHubRecovery(globalThis.prisma);
  });
}

let closing = false;
async function shutdown(signal) {
  if (closing) return;
  closing = true;
  console.log(`Received ${signal}; closing Meldora`);

  // Next's dev server can retain handles after its HTTP server has closed.
  // Keep a bounded fallback so Ctrl+C cannot leave the dev lock orphaned.
  const forceExit = setTimeout(() => {
    console.error("Meldora shutdown timed out; closing remaining connections");
    server.closeAllConnections?.();
    process.exit(1);
  }, 10_000);

  try {
    await Promise.all([githubRecovery?.close(), reviewEmails?.close()]);
    await Promise.allSettled([realtime.close(), app.close?.()]);
    clearTimeout(forceExit);
    process.exit(0);
  } catch (error) {
    console.error("Error while closing Meldora", errorType(error));
    clearTimeout(forceExit);
    process.exit(1);
  }
}

process.once("SIGINT", () => void shutdown("SIGINT"));
process.once("SIGTERM", () => void shutdown("SIGTERM"));

start().catch(async (error) => {
  console.error("Unable to start Meldora", errorType(error));
  try {
    await realtime.close();
  } finally {
    process.exitCode = 1;
  }
});
