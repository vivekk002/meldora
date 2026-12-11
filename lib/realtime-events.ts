import "server-only";
import { logger } from "@/lib/logger";

declare global {
  var meldoraPublishChatChange: ((channelId: string) => Promise<void>) | undefined;
}

export function publishChatChange(channelId: string) {
  const publish = globalThis.meldoraPublishChatChange;
  if (publish) void publish(channelId).catch((error) => logger.error("Could not publish chat update", { error }));
}
