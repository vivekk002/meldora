// ClamAV does not authenticate TCP clients. Permit only local or Railway private-network hosts.
function clamavEndpoint(env) {
  const socket = env.CLAMAV_SOCKET?.trim() || "";
  const port = env.CLAMAV_PORT?.trim() || "";
  const host = env.CLAMAV_HOST?.trim().toLowerCase() || "";
  if (!socket && !port && !host) return undefined;
  if (socket) return !port && !host && socket.startsWith("/") ? { path: socket } : null;
  if (!/^[1-9]\d{0,4}$/.test(port) || Number(port) > 65535) return null;
  const local = ["", "127.0.0.1", "::1", "localhost"].includes(host);
  const railway = /^[a-z0-9](?:[a-z0-9-]{0,61}[a-z0-9])?\.railway\.internal$/.test(host);
  if (!local && !railway) return null;
  return { host: host || "127.0.0.1", port: Number(port) };
}
module.exports = { clamavEndpoint };
