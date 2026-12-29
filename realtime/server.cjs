/* eslint-disable @typescript-eslint/no-require-imports -- The realtime server uses CommonJS. */
const { Server } = require("socket.io");
const { verifyToken } = require("@clerk/backend");
const { PrismaClient } = require("@prisma/client");

const MEMBERSHIP_CACHE_TTL_MS = 10_000;
const MEMBERSHIP_CACHE_MAX_SIZE = 5_000;
const JOIN_WINDOW_MS = 2_000;
const JOIN_MAX_PER_WINDOW = 8;

function attachRealtime(server) {
  const allowedOrigins = (process.env.REALTIME_ALLOWED_ORIGINS || "http://localhost:3000")
    .split(",")
    .map((value) => value.trim())
    .filter(Boolean);
  if (!process.env.CLERK_SECRET_KEY || !allowedOrigins.length) {
    throw new Error("Clerk secret and realtime allowed origins are required");
  }

  const globalForPrisma = globalThis;
  const prisma = globalForPrisma.prisma || new PrismaClient();
  globalForPrisma.prisma = prisma;
  const io = new Server(server, {
    transports: ["websocket"],
    // Allow direct push of a single text message (<= 4000 chars + metadata) while staying bounded.
    maxHttpBufferSize: 16_384,
    // Let Next.js handle its own upgrades, such as the development HMR socket.
    destroyUpgrade: false,
    allowRequest: (request, callback) => callback(null, allowedOrigins.includes(request.headers.origin)),
  });
  const connections = new Map();
  // Short-TTL RAM cache eliminates DB query storms on typing events and fanout.
  // The 15s security revalidation loop always bypasses this cache.
  const membershipCache = new Map();

  function invalidateChatCache(userId, channelId) {
    if (!userId && !channelId) {
      membershipCache.clear();
      return;
    }
    for (const key of membershipCache.keys()) {
      const [cachedUser, cachedChannel] = key.split(":");
      if ((userId && cachedUser !== userId) || (channelId && cachedChannel !== channelId)) continue;
      membershipCache.delete(key);
    }
  }
  globalThis.meldoraInvalidateChatCache = invalidateChatCache;

  async function membership(userId, channelId, write = false, bypassCache = false) {
    const cacheKey = `${userId}:${channelId}:${write ? "w" : "r"}`;
    const now = Date.now();
    if (!bypassCache) {
      const cached = membershipCache.get(cacheKey);
      if (cached && cached.expiresAt > now) return cached.allowed;
    }
    const row = await prisma.channel.findFirst({
      where: {
        id: channelId,
        isPrivate: false,
        OR: [
          { projectId: null },
          { workspace: { members: { some: { userId, role: "ADMIN" } } } },
          { project: { is: { members: { some: { userId, role: { permissions: { has: write ? "send_messages" : "view_chat" } }, membership: { role: { in: write ? ["ADMIN", "MEMBER"] : ["ADMIN", "MEMBER", "VIEWER"] } } } } } } },
        ],
        workspace: {
          members: {
            some: { userId, ...(write ? { role: { in: ["ADMIN", "MEMBER"] } } : {}) },
          },
        },
      },
      select: { id: true },
    });
    const allowed = Boolean(row);
    if (membershipCache.size >= MEMBERSHIP_CACHE_MAX_SIZE) {
      const oldestKey = membershipCache.keys().next().value;
      if (oldestKey) membershipCache.delete(oldestKey);
    }
    membershipCache.set(cacheKey, { allowed, expiresAt: now + MEMBERSHIP_CACHE_TTL_MS });
    return allowed;
  }

  async function publishChatChange(channelId, messageId, message) {
    const peers = await io.in(`channel:${channelId}`).fetchSockets();
    if (!peers.length) return;
    const accessCache = new Map();
    const canAccess = async (userId) => {
      if (!accessCache.has(userId)) accessCache.set(userId, membership(userId, channelId, false, false));
      return accessCache.get(userId);
    };
    const payload = message ? { messageId, message } : messageId ? { messageId } : {};
    await Promise.all(peers.map(async (peer) => {
      if (peer.data.expiresAt <= Date.now() || !await canAccess(peer.data.user.id)) peer.disconnect(true);
      else peer.emit("message:changed", payload);
    }));
  }
  globalThis.meldoraPublishChatChange = publishChatChange;

  io.use(async (socket, next) => {
    try {
      const token = socket.handshake.auth?.token;
      if (typeof token !== "string" || token.length > 8192) return next(new Error("Unauthorized"));
      const payload = await verifyToken(token, {
        secretKey: process.env.CLERK_SECRET_KEY,
        authorizedParties: allowedOrigins,
      });
      if (!payload.sub || !payload.exp || payload.exp * 1000 <= Date.now()) return next(new Error("Unauthorized"));
      const user = await prisma.user.findUnique({
        where: { clerkId: payload.sub },
        select: { id: true, name: true },
      });
      if (!user || (connections.get(user.id) || 0) >= 5) return next(new Error("Unauthorized"));
      socket.data.user = user;
      socket.data.expiresAt = payload.exp * 1000;
      connections.set(user.id, (connections.get(user.id) || 0) + 1);
      next();
    } catch {
      next(new Error("Unauthorized"));
    }
  });

  io.on("connection", (socket) => {
    let currentChannel = null;
    let lastMessageEvent = 0;
    let lastTypingEvent = 0;
    let joinTimestamps = [];
    const expiry = setTimeout(() => socket.disconnect(true), Math.max(0, socket.data.expiresAt - Date.now()));
    const revalidate = setInterval(async () => {
      try {
        if (currentChannel && !await membership(socket.data.user.id, currentChannel, false, true)) socket.disconnect(true);
      } catch {
        socket.disconnect(true);
      }
    }, 15000);
    const validId = (id) => typeof id === "string" && id.length > 0 && id.length <= 128;

    async function broadcast(event, payload) {
      const channelId = currentChannel;
      if (!channelId || !await membership(socket.data.user.id, channelId, event === "typing", false)) return;
      const peers = await io.in(`channel:${channelId}`).fetchSockets();
      const accessCache = new Map();
      const canAccess = async (userId) => {
        if (!accessCache.has(userId)) accessCache.set(userId, membership(userId, channelId, false, false));
        return accessCache.get(userId);
      };
      await Promise.all(peers.filter((peer) => peer.id !== socket.id).map(async (peer) => {
        if (peer.data.expiresAt <= Date.now() || !await canAccess(peer.data.user.id)) {
          peer.disconnect(true);
          return;
        }
        peer.emit(event, payload);
      }));
    }

    socket.on("join", async (channelId, acknowledge) => {
      if (typeof acknowledge !== "function") return;
      try {
        const now = Date.now();
        joinTimestamps = joinTimestamps.filter((ts) => now - ts < JOIN_WINDOW_MS);
        if (joinTimestamps.length >= JOIN_MAX_PER_WINDOW) return acknowledge({ ok: false, rateLimited: true });
        joinTimestamps.push(now);
        if (!validId(channelId) || !await membership(socket.data.user.id, channelId, false, false)) return acknowledge({ ok: false });
        if (currentChannel && currentChannel !== channelId) socket.leave(`channel:${currentChannel}`);
        currentChannel = channelId;
        await socket.join(`channel:${channelId}`);
        acknowledge({ ok: true });
      } catch {
        acknowledge({ ok: false });
      }
    });

    socket.on("message:created", async (messageId) => {
      if (!validId(messageId) || !currentChannel || Date.now() - lastMessageEvent < 100) return;
      lastMessageEvent = Date.now();
      try {
        const message = await prisma.message.findFirst({
          where: { id: messageId, channelId: currentChannel, authorId: socket.data.user.id },
          select: { id: true },
        });
        if (message) await broadcast("message:changed", { messageId });
      } catch { /* reconnect reconciliation fetches authoritative messages */ }
    });

    socket.on("typing", async (active) => {
      if (typeof active !== "boolean" || Date.now() - lastTypingEvent < 200) return;
      lastTypingEvent = Date.now();
      try {
        await broadcast("typing", {
          userId: socket.data.user.id,
          name: socket.data.user.name || "A teammate",
          active,
        });
      } catch { /* typing is ephemeral */ }
    });

    socket.on("disconnect", () => {
      clearTimeout(expiry);
      clearInterval(revalidate);
      const count = (connections.get(socket.data.user.id) || 1) - 1;
      if (count) connections.set(socket.data.user.id, count);
      else connections.delete(socket.data.user.id);
    });
  });

  return {
    io,
    close: () => new Promise((resolve) => {
      if (globalThis.meldoraPublishChatChange === publishChatChange) delete globalThis.meldoraPublishChatChange;
      if (globalThis.meldoraInvalidateChatCache === invalidateChatCache) delete globalThis.meldoraInvalidateChatCache;
      membershipCache.clear();
      io.close(async () => {
        await prisma.$disconnect();
        resolve();
      });
    }),
  };
}

module.exports = { attachRealtime };
