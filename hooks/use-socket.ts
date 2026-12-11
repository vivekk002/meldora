import { useCallback } from "react";
import type { Socket } from "socket.io-client";

function getDisabledSocket(): Socket | null {
  return null;
}

/**
 * Temporary compatibility hook while real-time delivery is disabled.
 *
 * REST remains the authoritative mutation path. Do not initialize a socket
 * until its server transport authenticates connections and authorizes every
 * room subscription and event.
 */
export function useSocket() {
  const socket = getDisabledSocket();
  const unavailable = useCallback((...payload: unknown[]) => {
    void payload;
  }, []);

  return {
    socket,
    isConnected: false,
    joinWorkspace: unavailable,
    leaveWorkspace: unavailable,
    sendMessage: unavailable,
    sendTypingStart: unavailable,
    sendTypingStop: unavailable,
    updateDocument: unavailable,
    updateTask: unavailable,
    updatePresence: unavailable,
    sendNotification: unavailable,
  };
}
