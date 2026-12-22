import "server-only";
import { createConnection } from "node:net";
import { clamavEndpoint } from "@/config/clamav-endpoint.cjs";

type Verdict = "skipped" | "clean" | "blocked" | "unavailable";

// Send bytes only to the configured local or private-network daemon.
export async function scanAttachment(bytes: Uint8Array): Promise<Verdict> {
  const endpoint = clamavEndpoint(process.env);
  if (endpoint === undefined) return process.env.UPLOAD_SCAN_REQUIRED === "true" ? "unavailable" : "skipped";
  if (!endpoint) return "unavailable";
  return new Promise<Verdict>((resolve) => {
    const socket = createConnection(endpoint);
    const deadline = setTimeout(() => finish("unavailable"), 15000);
    function finish(verdict: Verdict) {
      clearTimeout(deadline);
      socket.destroy();
      resolve(verdict);
    }
    socket.once("error", () => finish("unavailable"));
    socket.once("close", () => finish("unavailable"));
    socket.once("connect", () => {
      const length = Buffer.alloc(4);
      length.writeUInt32BE(bytes.byteLength);
      socket.write("zINSTREAM\0");
      socket.write(length);
      socket.write(bytes);
      socket.write(Buffer.alloc(4));
    });
    let reply = "";
    socket.on("data", chunk => {
      reply += chunk.toString("utf8");
      if (reply.length > 2048) return finish("unavailable");
      if (!reply.includes("\0")) return;
      if (reply === "stream: OK\0") return finish("clean");
      finish(reply.endsWith(" FOUND\0") ? "blocked" : "unavailable");
    });
  }).catch(() => "unavailable" as const);
}

export async function attachmentRejection(bytes: Uint8Array) {
  const verdict = await scanAttachment(bytes);
  if (verdict === "clean" || verdict === "skipped") return null;
  const headers = { "Cache-Control": "private, no-store" };
  if (verdict === "blocked") return Response.json({ error: "The malware scanner blocked this file." }, { status: 422, headers });
  return Response.json({ error: "File scanning is unavailable. Please try again later." }, { status: 503, headers });
}
