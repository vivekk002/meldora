import "server-only";
import { logger } from "@/lib/logger";

export type LiveChatMessage = {
  id: string;
  content: string;
  createdAt: string;
  updatedAt?: string;
  authorId: string;
  channelId: string;
  author: { id: string; name: string | null; image: string | null };
  document: null;
  work: null;
};

declare global {
  var meldoraPublishChatChange: ((channelId: string, messageId?: string, message?: LiveChatMessage) => Promise<void>) | undefined;
  var meldoraInvalidateChatCache: ((userId?: string, channelId?: string) => void) | undefined;
}

export function publishChatChange(channelId: string, messageId?: string, message?: LiveChatMessage) {
  const publish = globalThis.meldoraPublishChatChange;
  if (publish) void publish(channelId, messageId, message).catch((error) => logger.error("Could not publish chat update", { error }));
}

export function invalidateChatCache(userId?: string, channelId?: string) {
  globalThis.meldoraInvalidateChatCache?.(userId, channelId);
}
