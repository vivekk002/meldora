import "server-only";
import { logger } from "@/lib/logger";

declare global {
  var meldoraPublishChatChange: ((channelId: string, messageId?: string) => Promise<void>) | undefined;
}

export function publishChatChange(channelId: string, messageId?: string) {
  const publish = globalThis.meldoraPublishChatChange;
  if (publish) void publish(channelId, messageId).catch((error) => logger.error("Could not publish chat update", { error }));
}
