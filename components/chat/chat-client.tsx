"use client";

import { announceContextChange } from "@/lib/context-change";
import { useEffect, useLayoutEffect, useRef, useState, useCallback } from "react";
import { useRouter } from "next/navigation";
import { format, isToday, isYesterday } from "date-fns";
import {
  AlertCircle,
  ArrowDown,
  ArrowLeft,
  Check,
  Clock,
  Copy,
  FileText,
  FolderKanban,
  Hash,
  Link2,
  Menu,
  Plus,
  RotateCcw,
  Send,
  X,
} from "lucide-react";
import { Button } from "../ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { ScrollArea } from "../ui/scroll-area";
import { LinkedRecordRow } from "../dashboard/linked-record-row";
import CreateChannelDialog from "./create-channel-dialog";
import { useAuth } from "@clerk/nextjs";
import { io, type Socket } from "socket.io-client";
import { DocumentPicker, type Attachment } from "./document-picker";
import { fillChatHistoryGap } from "@/lib/chat-history";
import { MessageContent } from "./message-content";

interface ChannelItem {
  id: string;
  name: string;
  description: string | null;
  projectId: string | null;
  projectName: string | null;
  isDefault: boolean;
  canWrite: boolean;
  canAttach: boolean;
}

export interface MessageItem {
  id: string;
  content: string;
  createdAt: string;
  pending?: boolean;
  failed?: boolean;
  attachmentSnapshot?: Attachment;
  author: { id: string; name: string | null; image: string | null };
  document: { id: string; title: string } | null;
  work: { id: string; title: string; kind: "task" | "decision" } | null;
}

type CachedChannel = {
  messages: MessageItem[];
  hasMore: boolean;
  historyLoaded: boolean;
};

const GROUP_WINDOW_MS = 5 * 60 * 1000;
const SESSION_CACHE_PREFIX = "meldora:chat-cache:v1:";

function formatDayLabel(iso: string) {
  const date = new Date(iso);
  if (isToday(date)) return "Today";
  if (isYesterday(date)) return "Yesterday";
  return format(date, "EEEE, MMM d");
}

function sameDay(a: string, b: string) {
  return new Date(a).toDateString() === new Date(b).toDateString();
}

function isGrouped(prev: MessageItem | undefined, current: MessageItem) {
  if (!prev) return false;
  if (prev.author.id !== current.author.id) return false;
  if (!sameDay(prev.createdAt, current.createdAt)) return false;
  return new Date(current.createdAt).getTime() - new Date(prev.createdAt).getTime() <= GROUP_WINDOW_MS;
}

function readSessionCache(channelId: string): CachedChannel | null {
  try {
    const raw = sessionStorage.getItem(`${SESSION_CACHE_PREFIX}${channelId}`);
    if (!raw) return null;
    const parsed = JSON.parse(raw) as CachedChannel;
    if (!Array.isArray(parsed.messages)) return null;
    return { messages: parsed.messages.slice(-100), hasMore: Boolean(parsed.hasMore), historyLoaded: Boolean(parsed.historyLoaded) };
  } catch {
    return null;
  }
}

function writeSessionCache(channelId: string, value: CachedChannel) {
  try {
    const confirmed = value.messages.filter((m) => !m.pending && !m.failed).slice(-80);
    sessionStorage.setItem(`${SESSION_CACHE_PREFIX}${channelId}`, JSON.stringify({
      messages: confirmed,
      hasMore: value.hasMore,
      historyLoaded: value.historyLoaded,
    }));
  } catch {
    // Ignore storage quota or privacy-mode restrictions.
  }
}

function mergeMessages(previous: MessageItem[], incoming: MessageItem[]): MessageItem[] {
  if (!incoming.length) return previous;
  const merged = new Map(previous.map((message) => [message.id, message]));
  for (const message of incoming) merged.set(message.id, message);
  return [...merged.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
}

function channelDisplayName(channel: ChannelItem) {
  return channel.name.trim().toLowerCase() || "general";
}

function bubbleRadiusClass(own: boolean, isStart: boolean, isEnd: boolean) {
  if (own) {
    if (isStart && isEnd) return "rounded-2xl rounded-br-sm";
    if (isStart) return "rounded-2xl rounded-br-md";
    if (isEnd) return "rounded-2xl rounded-tr-md rounded-br-sm";
    return "rounded-2xl rounded-r-md";
  }
  if (isStart && isEnd) return "rounded-2xl rounded-bl-sm";
  if (isStart) return "rounded-2xl rounded-bl-md";
  if (isEnd) return "rounded-2xl rounded-tl-md rounded-bl-sm";
  return "rounded-2xl rounded-l-md";
}

export default function ChatClient({
  currentUserId,
  currentUserName = "You",
  initialChannels,
  workspaceWrite,
  projects,
  initialChannelId,
  projectContextId,
  initialMessages = [],
  initialHasMore = false,
  initialReadBoundary = null,
}: {
  currentUserId: string;
  currentUserName?: string;
  initialChannels: ChannelItem[];
  workspaceWrite: boolean;
  projects: { id: string; name: string; canManage: boolean; canWrite: boolean; canViewWork: boolean }[];
  initialChannelId?: string;
  projectContextId?: string;
  initialMessages?: MessageItem[];
  initialHasMore?: boolean;
  initialReadBoundary?: { through: string; since: string } | null;
}) {
  const router = useRouter();
  const [channels, setChannels] = useState<ChannelItem[]>(initialChannels);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialChannelId ?? (projectContextId ? initialChannels[0]?.id : initialChannels.find((channel) => !channel.projectId && channel.isDefault)?.id ?? initialChannels.find((channel) => !channel.projectId)?.id) ?? null,
  );
  const selectedChannel = channels.find((channel) => channel.id === selectedId);
  const canWrite = selectedChannel?.canWrite ?? false;

  const cacheRef = useRef<Map<string, CachedChannel>>(new Map());
  if (initialChannelId && !cacheRef.current.has(initialChannelId) && initialMessages.length > 0) {
    cacheRef.current.set(initialChannelId, { messages: initialMessages, hasMore: initialHasMore, historyLoaded: true });
  }

  const [messages, setMessages] = useState<MessageItem[]>(initialMessages);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const input = selectedId ? drafts[selectedId] ?? "" : "";
  const [createOpen, setCreateOpen] = useState(false);
  const [error, setError] = useState("");
  const [navigationError, setNavigationError] = useState("");
  const [switchingContext, setSwitchingContext] = useState(false);
  const [pickerOpen, setPickerOpen] = useState(false);
  const [attachments, setAttachments] = useState<Record<string, Attachment | undefined>>({});
  const attachment = selectedId ? attachments[selectedId] : undefined;
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const [unseenCount, setUnseenCount] = useState(0);
  const [showScrollBottom, setShowScrollBottom] = useState(false);
  const [copiedId, setCopiedId] = useState<string | null>(null);
  const [connectionFailures, setConnectionFailures] = useState(0);
  const composerRef = useRef<HTMLTextAreaElement>(null);
  const copyTimerRef = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);

  useEffect(() => {
    const element = composerRef.current;
    if (!element) return;
    element.style.height = "auto";
    element.style.height = `${Math.min(element.scrollHeight, 160)}px`;
  }, [input, selectedId]);

  const [socketConnected, setSocketConnected] = useState(false);
  const [channelJoined, setChannelJoined] = useState(false);
  const connected = socketConnected && channelJoined;
  const [loadingMessages, setLoadingMessages] = useState(false);
  const [loadError, setLoadError] = useState("");
  const [hasOlderMessages, setHasOlderMessages] = useState(initialHasMore);
  const [loadingOlderMessages, setLoadingOlderMessages] = useState(false);
  const [olderMessagesError, setOlderMessagesError] = useState("");
  const [showChannels, setShowChannels] = useState(!selectedId);

  const socketRef = useRef<Socket | null>(null);
  const loadChannelRef = useRef<((channelId: string, incremental?: boolean) => Promise<void>) | undefined>(undefined);
  const joinGenerationRef = useRef(0);
  const { getToken } = useAuth();
  const lastTypingRef = useRef(0);
  const scrollAreaRef = useRef<HTMLDivElement>(null);
  const stickToBottom = useRef(true);
  const selectedRef = useRef(selectedId);
  const historyLoadedRef = useRef(Boolean(initialChannelId));
  const hasOlderRef = useRef(initialHasMore);
  const previousScrollRef = useRef<{ height: number; top: number } | null>(null);
  const messagesRef = useRef<MessageItem[]>(initialMessages);
  const readBoundary = useRef<{ through: string; since: string } | null>(initialReadBoundary);
  const initialMountRef = useRef(true);

  useEffect(() => {
    if (!Object.values(drafts).some((draft) => draft.trim()) && !Object.values(attachments).some(Boolean)) return;
    const guard = (event: Event) => { if (!window.confirm("Your chat drafts have not been sent. Switch anyway?")) event.preventDefault(); };
    window.addEventListener("meldora:before-context-change", guard);
    return () => window.removeEventListener("meldora:before-context-change", guard);
  }, [drafts, attachments]);

  useLayoutEffect(() => {
    messagesRef.current = messages;
    if (selectedId) {
      const entry: CachedChannel = { messages, hasMore: hasOlderRef.current, historyLoaded: historyLoadedRef.current };
      cacheRef.current.set(selectedId, entry);
      if (historyLoadedRef.current) writeSessionCache(selectedId, entry);
    }
  }, [messages, selectedId]);

  const markReadWhenCovered = useCallback((channelId: string, oldest: MessageItem | undefined, hasMore: boolean) => {
    const boundary = readBoundary.current;
    if (!boundary || (hasMore && (!oldest || oldest.createdAt > boundary.since))) return;
    readBoundary.current = null;
    void fetch("/api/v1/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ channelId, through: boundary.through }) })
      .then((response) => { if (response.ok) window.dispatchEvent(new Event("notifications:refresh")); else if (selectedRef.current === channelId && !readBoundary.current) readBoundary.current = boundary; })
      .catch(() => { if (selectedRef.current === channelId && !readBoundary.current) readBoundary.current = boundary; });
  }, []);

  // Mark SSR-loaded channel notifications as read on mount if covered.
  useEffect(() => {
    if (initialChannelId && initialReadBoundary) {
      markReadWhenCovered(initialChannelId, initialMessages[0], initialHasMore);
    }
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  const joinChannel = useCallback((socket: Socket | null, channelId: string | null, reloadOnJoin: boolean) => {
    if (!socket?.connected || !channelId) return;
    const joinVersion = ++joinGenerationRef.current;
    socket.emit("join", channelId, (result: { ok: boolean; rateLimited?: boolean }) => {
      if (selectedRef.current !== channelId || joinVersion !== joinGenerationRef.current) return;
      if (!result.ok) {
        if (result.rateLimited) {
          // Retry briefly rather than treating rapid switching as revoked access.
          setTimeout(() => {
            if (selectedRef.current === channelId && joinVersion === joinGenerationRef.current) {
              joinChannel(socket, channelId, reloadOnJoin);
            }
          }, 250);
          return;
        }
        setMessages([]);
        setLoadError("This channel is no longer available.");
        setLoadingMessages(false);
        setChannelJoined(false);
        socket.disconnect();
        return;
      }
      setChannelJoined(true);
      if (reloadOnJoin) void loadChannelRef.current?.(channelId, true);
    });
  }, []);

  // Maintain one authenticated Socket.IO connection across channel switches.
  useEffect(() => {
    let cancelled = false;
    let retryTimer: ReturnType<typeof setTimeout> | undefined;
    const typingTimers = new Map<string, ReturnType<typeof setTimeout>>();
    const typingNames = new Map<string, string>();
    const socket = io(window.location.origin, {
      transports: ["websocket"],
      auth: (callback) => { void getToken().then((token) => callback({ token })).catch(() => callback({ token: null })); },
    });
    socketRef.current = socket;

    socket.on("connect", () => {
      if (cancelled) return;
      setSocketConnected(true);
      setConnectionFailures(0);
      joinChannel(socket, selectedRef.current, true);
    });

    socket.on("message:changed", (event?: { messageId?: string; message?: MessageItem }) => {
      const channelId = selectedRef.current;
      if (!channelId) return;
      // Fast path: full plain-text message pushed directly over Socket.IO (0 extra HTTP round-trips).
      if (event?.message && event.message.id) {
        const incoming = event.message;
        const alreadyKnown = messagesRef.current.some((m) => !m.pending && m.id === incoming.id);
        if (alreadyKnown) return;
        setMessages((previous) => {
          if (previous.some((m) => !m.pending && m.id === incoming.id)) return previous;
          return mergeMessages(previous, [incoming]);
        });
        if (!stickToBottom.current && incoming.author.id !== currentUserId) {
          setUnseenCount((count) => count + 1);
        }
        return;
      }
      if (event?.messageId && messagesRef.current.some((message) => !message.pending && message.id === event.messageId)) return;
      void loadChannelRef.current?.(channelId, true);
    });

    socket.on("typing", (event: { userId: string; name: string; active: boolean }) => {
      const timer = typingTimers.get(event.userId);
      if (timer) clearTimeout(timer);
      if (event.active) {
        typingNames.set(event.userId, event.name);
        typingTimers.set(event.userId, setTimeout(() => { typingNames.delete(event.userId); setTypingUsers([...typingNames.values()]); }, 6000));
      } else typingNames.delete(event.userId);
      setTypingUsers([...typingNames.values()]);
    });

    socket.on("disconnect", (reason) => {
      setSocketConnected(false);
      setChannelJoined(false);
      setTypingUsers([]);
      if (!cancelled && reason === "io server disconnect") socket.connect();
    });

    socket.on("connect_error", () => {
      if (!cancelled) {
        setSocketConnected(false);
        setChannelJoined(false);
        setConnectionFailures((count) => Math.min(count + 1, 99));
        if (!socket.active) retryTimer = setTimeout(() => socket.connect(), 3000);
      }
    });

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      typingTimers.forEach(clearTimeout);
      socket.disconnect();
      if (socketRef.current === socket) socketRef.current = null;
    };
  }, [getToken, joinChannel, currentUserId]);

  // Instant cache restore + quiet delta reconciliation on channel switch.
  useEffect(() => {
    selectedRef.current = selectedId;
    setError("");
    setLoadError("");
    setLoadingOlderMessages(false);
    setOlderMessagesError("");
    previousScrollRef.current = null;
    setChannelJoined(false);
    setTypingUsers([]);
    setUnseenCount(0);
    setShowScrollBottom(false);
    lastTypingRef.current = 0;
    stickToBottom.current = true;

    if (!selectedId) {
      setMessages([]);
      setLoadingMessages(false);
      return;
    }

    const isInitialSsrChannel = initialMountRef.current && selectedId === initialChannelId && initialMessages.length >= 0 && historyLoadedRef.current;
    initialMountRef.current = false;

    const cached = isInitialSsrChannel
      ? { messages: initialMessages, hasMore: initialHasMore, historyLoaded: true }
      : cacheRef.current.get(selectedId) ?? readSessionCache(selectedId);

    if (cached) {
      cacheRef.current.set(selectedId, cached);
      setMessages(cached.messages);
      messagesRef.current = cached.messages;
      setHasOlderMessages(cached.hasMore);
      hasOlderRef.current = cached.hasMore;
      historyLoadedRef.current = cached.historyLoaded;
      setLoadingMessages(false);
    } else {
      setMessages([]);
      messagesRef.current = [];
      setHasOlderMessages(false);
      hasOlderRef.current = false;
      historyLoadedRef.current = false;
      readBoundary.current = null;
      setLoadingMessages(true);
    }

    let cancelled = false;
    const controller = new AbortController();
    let requestVersion = 0;

    const load = async (channelId = selectedId, incremental = false) => {
      const version = ++requestVersion;
      const confirmed = messagesRef.current.filter((message) => !message.pending && !message.failed);
      const lastConfirmed = confirmed.at(-1);
      const useAfter = incremental && historyLoadedRef.current && Boolean(lastConfirmed);
      const url = useAfter
        ? `/api/v1/channels/${encodeURIComponent(channelId)}/messages?after=${encodeURIComponent(lastConfirmed!.id)}`
        : `/api/v1/channels/${encodeURIComponent(channelId)}/messages`;

      try {
        const res = await fetch(url, { cache: "no-store", signal: controller.signal });
        if (cancelled) return;
        if (res.status === 401 || res.status === 404) {
          setMessages([]);
          setLoadError("This channel is no longer available. Refresh or sign in again.");
          setLoadingMessages(false);
          return;
        }
        if (!res.ok) throw new Error();

        let data: MessageItem[] = await res.json();
        const headerHasMore = res.headers.get("X-Messages-Has-More") === "true";

        if (useAfter && headerHasMore) {
          const fullRes = await fetch(`/api/v1/channels/${encodeURIComponent(channelId)}/messages`, { cache: "no-store", signal: controller.signal });
          if (cancelled) return;
          if (!fullRes.ok) throw new Error();
          data = await fullRes.json();
          const fullHasMore = fullRes.headers.get("X-Messages-Has-More") === "true";
          if (confirmed.length && data.length) {
            const known = new Set(confirmed.map((message) => message.id));
            const reconciled = await fillChatHistoryGap(data, fullHasMore, known, async (before) => {
              const olderResponse = await fetch(`/api/v1/channels/${encodeURIComponent(channelId)}/messages?before=${encodeURIComponent(before)}`, { cache: "no-store", signal: controller.signal });
              if (!olderResponse.ok) throw new Error("Could not reconcile messages");
              return { items: await olderResponse.json() as MessageItem[], hasMore: olderResponse.headers.get("X-Messages-Has-More") === "true" };
            });
            data = reconciled.items;
          }
        } else if (!useAfter && historyLoadedRef.current && confirmed.length && data.length) {
          const known = new Set(confirmed.map((message) => message.id));
          const reconciled = await fillChatHistoryGap(data, headerHasMore, known, async (before) => {
            const olderResponse = await fetch(`/api/v1/channels/${encodeURIComponent(channelId)}/messages?before=${encodeURIComponent(before)}`, { cache: "no-store", signal: controller.signal });
            if (!olderResponse.ok) throw new Error("Could not reconcile messages");
            return { items: await olderResponse.json() as MessageItem[], hasMore: olderResponse.headers.get("X-Messages-Has-More") === "true" };
          });
          data = reconciled.items;
        }

        if (!cancelled && version === requestVersion) {
          const initialLoad = !historyLoadedRef.current;
          if (initialLoad) {
            hasOlderRef.current = headerHasMore;
            setHasOlderMessages(headerHasMore);
            historyLoadedRef.current = true;
          }
          setMessages((previous) => {
            if (initialLoad) {
              const local = previous.filter((message) => message.pending || message.failed);
              const merged = [...data, ...local.filter((item) => !data.some((confirmedItem) => confirmedItem.id === item.id))];
              return JSON.stringify(previous) === JSON.stringify(merged) ? previous : merged;
            }
            if (!data.length) return previous;
            return mergeMessages(previous, data);
          });
          setLoadError("");
          setLoadingMessages(false);
          const through = res.headers.get("X-Messages-Read-Through");
          const since = res.headers.get("X-Messages-Unread-Since");
          if (through && since) {
            readBoundary.current = { through, since };
            const oldest = messagesRef.current.find((m) => !m.pending && !m.failed) ?? data[0];
            markReadWhenCovered(channelId, oldest, hasOlderRef.current);
          }
        }
      } catch {
        if (!cancelled && version === requestVersion && !messagesRef.current.length) {
          setLoadError("Unable to load messages. Reconnect or choose the channel again.");
          setLoadingMessages(false);
        }
      }
    };

    loadChannelRef.current = load;
    // If we already rendered SSR or cached messages, fetch only newer deltas in the background.
    if (!isInitialSsrChannel) {
      void load(selectedId, Boolean(cached?.historyLoaded));
    }
    joinChannel(socketRef.current, selectedId, false);
    const reconciliationTimer = setInterval(() => void load(selectedId, true), 25_000);

    return () => {
      cancelled = true;
      controller.abort();
      clearInterval(reconciliationTimer);
      if (loadChannelRef.current === load) loadChannelRef.current = undefined;
    };
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [selectedId, joinChannel, markReadWhenCovered]);

  function updateInput(value: string) {
    if (!selectedId || !canWrite) return;
    setDrafts((current) => ({ ...current, [selectedId]: value }));
    if (!value.trim()) {
      lastTypingRef.current = 0;
      socketRef.current?.emit("typing", false);
    } else if (Date.now() - lastTypingRef.current >= 3000) {
      lastTypingRef.current = Date.now();
      socketRef.current?.emit("typing", true);
    }
  }

  const scrollToBottom = useCallback(() => {
    const viewport = scrollAreaRef.current?.querySelector<HTMLElement>('[data-slot="scroll-area-viewport"]');
    if (!viewport) return;
    viewport.scrollTop = viewport.scrollHeight;
    stickToBottom.current = true;
    setUnseenCount(0);
    setShowScrollBottom(false);
  }, []);

  const copyMessage = useCallback(async (id: string, content: string) => {
    try {
      await navigator.clipboard.writeText(content);
      setCopiedId(id);
      if (copyTimerRef.current) clearTimeout(copyTimerRef.current);
      copyTimerRef.current = setTimeout(() => setCopiedId((current) => (current === id ? null : current)), 1500);
    } catch {
      // Clipboard API may be unavailable in restricted contexts.
    }
  }, []);

  const retryRealtimeConnection = useCallback(() => {
    setConnectionFailures(0);
    const socket = socketRef.current;
    if (!socket) return;
    if (!socket.connected) socket.connect();
    else joinChannel(socket, selectedRef.current, true);
  }, [joinChannel]);

  useLayoutEffect(() => {
    const viewport = scrollAreaRef.current?.querySelector<HTMLElement>('[data-slot="scroll-area-viewport"]');
    if (!viewport) return;
    if (previousScrollRef.current) {
      viewport.scrollTop = viewport.scrollHeight - previousScrollRef.current.height + previousScrollRef.current.top;
      previousScrollRef.current = null;
    } else if (stickToBottom.current) {
      viewport.scrollTop = viewport.scrollHeight;
    }
  }, [messages]);

  const mayChangeContext = () => window.dispatchEvent(new Event("meldora:before-context-change", { cancelable: true }));

  async function openProjectChannel(projectId: string, channelId: string, checked = false) {
    if (switchingContext || (!checked && !mayChangeContext())) return;
    setSwitchingContext(true);
    setNavigationError("");
    try {
      const response = await fetch("/api/v1/projects/active", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId, permission: "view_chat" }) });
      if (!response.ok) throw new Error();
      announceContextChange();
      router.push(`/dashboard/chat?scope=project&project=${encodeURIComponent(projectId)}&channel=${encodeURIComponent(channelId)}`);
    } catch {
      setNavigationError("Could not open project chat. Check your access and try again.");
      setSwitchingContext(false);
    }
  }

  function guardWorkLink(event: React.MouseEvent<HTMLAnchorElement>) {
    if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && !mayChangeContext()) event.preventDefault();
  }

  function openWorkspaceChat() {
    if (mayChangeContext()) router.push("/dashboard/chat");
  }

  async function switchProjectChat(projectId: string) {
    if (switchingContext || !projectId || projectId === projectContextId || !mayChangeContext()) return;
    setSwitchingContext(true);
    setNavigationError("");
    try {
      const response = await fetch("/api/v1/projects/active", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId, permission: "view_chat" }) });
      if (!response.ok) throw new Error();
      announceContextChange();
      router.push(`/dashboard/chat?scope=project&project=${encodeURIComponent(projectId)}`);
    } catch {
      setNavigationError("Could not switch project chat. Check your access and try again.");
      setSwitchingContext(false);
    }
  }

  const selectChannel = (id: string) => {
    if (id === selectedId) { setShowChannels(false); return; }
    selectedRef.current = id;
    setSelectedId(id);
    setShowChannels(false);
  };

  const loadOlderMessages = async () => {
    const firstConfirmed = messages.find((m) => !m.pending && !m.failed);
    if (!selectedId || !firstConfirmed || loadingOlderMessages) return;
    const channelId = selectedId;
    setLoadingOlderMessages(true);
    setOlderMessagesError("");
    try {
      const cursor = encodeURIComponent(firstConfirmed.id);
      const response = await fetch(`/api/v1/channels/${encodeURIComponent(channelId)}/messages?before=${cursor}`, { cache: "no-store" });
      if (!response.ok) throw new Error("Could not load older messages.");
      const older: MessageItem[] = await response.json();
      if (selectedRef.current !== channelId) return;
      historyLoadedRef.current = true;
      stickToBottom.current = false;
      const viewport = scrollAreaRef.current?.querySelector<HTMLElement>('[data-slot="scroll-area-viewport"]');
      if (viewport && older.length) previousScrollRef.current = { height: viewport.scrollHeight, top: viewport.scrollTop };
      hasOlderRef.current = response.headers.get("X-Messages-Has-More") === "true";
      setHasOlderMessages(hasOlderRef.current);
      markReadWhenCovered(channelId, older[0] ?? messagesRef.current[0], hasOlderRef.current);
      setMessages((current) => mergeMessages(older, current));
    } catch {
      if (selectedRef.current === channelId) setOlderMessagesError("Could not load older messages. Please try again.");
    } finally {
      if (selectedRef.current === channelId) setLoadingOlderMessages(false);
    }
  };

  const dispatchMessage = useCallback(async (channelId: string, tempId: string, content: string, pendingAttachment?: Attachment) => {
    setError("");
    try {
      const res = await fetch(`/api/v1/channels/${channelId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, ...(pendingAttachment ? { [`${pendingAttachment.kind}Id`]: pendingAttachment.id } : {}) }),
      });

      if (res.ok) {
        const saved: MessageItem = await res.json();
        const updateChannel = (items: MessageItem[]) => {
          const withoutTemp = items.filter((item) => item.id !== tempId);
          return mergeMessages(withoutTemp, [saved]);
        };
        if (selectedRef.current === channelId) {
          setMessages(updateChannel);
        } else {
          const existing = cacheRef.current.get(channelId);
          if (existing) cacheRef.current.set(channelId, { ...existing, messages: updateChannel(existing.messages) });
        }
      } else {
        const body = await res.json().catch(() => null);
        const messageText = res.status === 403 || res.status === 404
          ? body?.error || "You can’t send messages in this channel."
          : "Message failed to send. Tap Retry to try again.";
        if (selectedRef.current === channelId) {
          setMessages((current) => current.map((item) => item.id === tempId ? { ...item, pending: false, failed: true } : item));
          setError(messageText);
        }
      }
    } catch {
      if (selectedRef.current === channelId) {
        setMessages((current) => current.map((item) => item.id === tempId ? { ...item, pending: false, failed: true } : item));
        setError("Connection issue — message not sent. Tap Retry to try again.");
      }
    }
  }, []);

  // Never block sending while the WebSocket is still connecting (messages post immediately via HTTP + optimistic UI).
  const send = useCallback(() => {
    if (!canWrite || !selectedId || (!input.trim() && !attachment)) return;
    const channelId = selectedId;
    const content = input.trim();
    const pendingAttachment = attachment;
    const tempId = `optimistic-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const cachedAuthor = messagesRef.current.find((item) => item.author.id === currentUserId)?.author ?? { id: currentUserId, name: currentUserName, image: null };
    const optimisticMessage: MessageItem = {
      id: tempId,
      content,
      createdAt: new Date().toISOString(),
      pending: true,
      attachmentSnapshot: pendingAttachment,
      author: cachedAuthor,
      document: pendingAttachment?.kind === "document" ? { id: pendingAttachment.id, title: pendingAttachment.title } : null,
      work: pendingAttachment && pendingAttachment.kind !== "document" ? { id: pendingAttachment.id, title: pendingAttachment.title, kind: pendingAttachment.kind } : null,
    };

    socketRef.current?.emit("typing", false);
    lastTypingRef.current = 0;
    stickToBottom.current = true;
    setUnseenCount(0);
    setDrafts((current) => ({ ...current, [channelId]: "" }));
    if (pendingAttachment) {
      setAttachments((current) => ({ ...current, [channelId]: undefined }));
    }
    setMessages((current) => [...current, optimisticMessage]);
    void dispatchMessage(channelId, tempId, content, pendingAttachment);
  }, [selectedId, input, canWrite, attachment, currentUserId, currentUserName, dispatchMessage]);

  const retryMessage = useCallback((failedMsg: MessageItem) => {
    if (!selectedId) return;
    setMessages((current) => current.map((item) => item.id === failedMsg.id ? { ...item, pending: true, failed: false } : item));
    void dispatchMessage(selectedId, failedMsg.id, failedMsg.content, failedMsg.attachmentSnapshot);
  }, [selectedId, dispatchMessage]);

  const activeScopeChannels = channels.filter((channel) => (projectContextId ? channel.projectId === projectContextId : !channel.projectId));
  const defaultChannels = activeScopeChannels.filter((channel) => channel.isDefault);
  const customChannels = activeScopeChannels.filter((channel) => !channel.isDefault);
  const canAddChannel = projectContextId
    ? projects.some((project) => project.id === projectContextId && project.canManage)
    : workspaceWrite || projects.some((project) => project.canManage);
  const activeProjectName = projectContextId ? projects.find((project) => project.id === projectContextId)?.name : null;

  return (
    <div className="flex h-[calc(100dvh-6.25rem)] min-h-80 w-full max-w-7xl min-w-0 overflow-hidden rounded-xl border border-border bg-card shadow-sm sm:h-[calc(100dvh-7rem)]">
      {/* Channel rail */}
      <aside className={`${showChannels ? "flex w-full" : "hidden"} sm:flex sm:w-60 shrink-0 flex-col border-r border-border bg-muted/20`}>
        <div className="border-b border-border px-4 py-3.5">
          <div className="flex items-center justify-between gap-2">
            <h1 className="truncate text-sm font-semibold tracking-tight text-foreground">
              {projectContextId ? activeProjectName || "Project chat" : "Workspace chat"}
            </h1>
            {canAddChannel && (
              <Button
                type="button"
                variant="ghost"
                size="icon"
                className="size-7 shrink-0 text-muted-foreground hover:text-foreground"
                aria-label="Add channel"
                title="Add channel"
                onClick={() => setCreateOpen(true)}
                disabled={switchingContext}
              >
                <Plus className="size-4" />
              </Button>
            )}
          </div>
          <p className="mt-0.5 truncate text-xs text-muted-foreground">
            {projectContextId ? "Project channels" : "All workspace members"}
          </p>
          {projectContextId && (
            <div className="mt-2.5 space-y-2">
              {projects.length > 1 && (
                <label className="block">
                  <span className="sr-only">Switch project chat</span>
                  <select
                    value={projectContextId}
                    disabled={switchingContext}
                    onChange={(event) => void switchProjectChat(event.target.value)}
                    className="h-8 w-full rounded-md border border-input bg-background px-2 text-xs font-medium text-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:opacity-50"
                  >
                    {projects.map((project) => (
                      <option key={project.id} value={project.id}>
                        {project.name}
                      </option>
                    ))}
                  </select>
                </label>
              )}
              <button
                type="button"
                onClick={openWorkspaceChat}
                className="inline-flex items-center gap-1.5 rounded-sm text-xs font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
              >
                <ArrowLeft className="size-3" aria-hidden="true" />
                Back to workspace chat
              </button>
            </div>
          )}
        </div>

        {navigationError && <p role="alert" className="px-3 pt-2 text-xs text-destructive">{navigationError}</p>}

        <ScrollArea className="flex-1">
          <div className="space-y-4 p-2.5">
            <section aria-label={projectContextId ? "Project channels" : "Workspace channels"} className="space-y-0.5">
              {defaultChannels.map((channel) => (
                <button
                  key={channel.id}
                  type="button"
                  onClick={() => selectChannel(channel.id)}
                  disabled={switchingContext}
                  aria-current={selectedId === channel.id ? "true" : undefined}
                  className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ring ${selectedId === channel.id ? "bg-accent font-semibold text-accent-foreground" : "text-foreground/85 hover:bg-muted/80 hover:text-foreground"}`}
                >
                  <Hash className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="truncate">{channelDisplayName(channel)}</span>
                </button>
              ))}
              {customChannels.map((channel) => (
                <button
                  key={channel.id}
                  type="button"
                  onClick={() => selectChannel(channel.id)}
                  disabled={switchingContext}
                  aria-current={selectedId === channel.id ? "true" : undefined}
                  className={`flex w-full items-center gap-2 rounded-lg px-2.5 py-2 text-left text-sm transition-colors focus-visible:outline-2 focus-visible:outline-ring ${selectedId === channel.id ? "bg-accent font-semibold text-accent-foreground" : "text-foreground/85 hover:bg-muted/80 hover:text-foreground"}`}
                >
                  <Hash className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />
                  <span className="truncate">{channelDisplayName(channel)}</span>
                </button>
              ))}
            </section>

            {!projectContextId && projects.some((project) => channels.some((channel) => channel.projectId === project.id)) && (
              <section aria-label="Project chats" className="space-y-1 border-t border-border/70 pt-3">
                <h2 className="px-2.5 pb-1 text-xs font-medium text-muted-foreground">Projects</h2>
                {projects.map((project) => {
                  const projectChannels = channels.filter((channel) => channel.projectId === project.id);
                  const primary = projectChannels.find((channel) => channel.isDefault) ?? projectChannels[0];
                  if (!primary) return null;
                  const extras = projectChannels.filter((channel) => channel.id !== primary.id);
                  return (
                    <div key={project.id} className="space-y-0.5">
                      <button
                        type="button"
                        onClick={() => void openProjectChannel(project.id, primary.id)}
                        disabled={switchingContext}
                        className="flex w-full items-center gap-2 rounded-lg px-2.5 py-1.5 text-left text-sm text-foreground/85 transition-colors hover:bg-muted/80 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        <FolderKanban className="size-3.5 shrink-0 text-muted-foreground" aria-hidden="true" />
                        <span className="truncate">{project.name}</span>
                      </button>
                      {extras.length > 0 && (
                        <div className="space-y-0.5 pl-6">
                          {extras.map((channel) => (
                            <button
                              key={channel.id}
                              type="button"
                              onClick={() => void openProjectChannel(project.id, channel.id)}
                              disabled={switchingContext}
                              className="flex w-full items-center gap-1.5 rounded-md px-2 py-1 text-left text-xs text-muted-foreground transition-colors hover:bg-muted/80 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                            >
                              <Hash className="size-3 shrink-0" aria-hidden="true" />
                              <span className="truncate">{channelDisplayName(channel)}</span>
                            </button>
                          ))}
                        </div>
                      )}
                    </div>
                  );
                })}
              </section>
            )}
          </div>
        </ScrollArea>
      </aside>

      {/* Main conversation pane */}
      <div className={`${showChannels ? "hidden" : "flex"} sm:flex min-w-0 flex-1 flex-col bg-card`}>
        <header className="flex items-center justify-between gap-3 border-b border-border px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Button type="button" variant="ghost" size="icon" className="size-8 shrink-0 sm:hidden" aria-label="Show channels" onClick={() => setShowChannels(true)}>
              <Menu className="size-4" />
            </Button>
            <div className="min-w-0">
              <div className="flex items-center gap-1.5">
                {selectedChannel && <Hash className="size-4 shrink-0 text-muted-foreground" aria-hidden="true" />}
                <p className="truncate text-sm font-semibold tracking-tight text-foreground">
                  {selectedChannel ? channelDisplayName(selectedChannel) : "Select a channel"}
                </p>
              </div>
              {selectedChannel && (
                <p className="mt-0.5 truncate text-xs text-muted-foreground">
                  {selectedChannel.description || (selectedChannel.projectId ? `${selectedChannel.projectName} · Project members & workspace admins` : "Open to all workspace members")}
                </p>
              )}
            </div>
          </div>

          {selectedId && (() => {
            const isUnavailable = !connected && connectionFailures >= 3;
            const isReconnecting = !connected && connectionFailures > 0 && connectionFailures < 3;
            const label = connected ? "Live" : isUnavailable ? "Offline · Retry" : isReconnecting ? "Reconnecting" : "Connecting";
            const dotClass = connected ? "bg-primary" : isUnavailable ? "bg-destructive" : "bg-copper";
            if (isUnavailable) {
              return (
                <button
                  type="button"
                  role="status"
                  aria-live="polite"
                  onClick={retryRealtimeConnection}
                  title="Realtime connection failed. Messages still send normally. Click to retry live updates."
                  className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-destructive/30 bg-destructive/10 px-2.5 py-1 text-xs font-medium text-destructive transition-colors hover:bg-destructive/15 focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <span aria-hidden="true" className={`size-1.5 rounded-full ${dotClass}`} />
                  {label}
                </button>
              );
            }
            return (
              <span
                role="status"
                aria-live="polite"
                title={connected ? "Live updates active" : "Connecting to live updates. Messages still send normally."}
                className="inline-flex shrink-0 items-center gap-1.5 rounded-full border border-border bg-muted/40 px-2.5 py-1 text-xs font-medium text-muted-foreground"
              >
                <span aria-hidden="true" className={`size-1.5 rounded-full ${dotClass}`} />
                {label}
              </span>
            );
          })()}
        </header>

        <div className="relative flex min-h-0 flex-1 flex-col">
          <ScrollArea
            ref={scrollAreaRef}
            className="flex-1 min-h-0"
            onScrollCapture={(event) => {
              const viewport = event.target as HTMLElement;
              if (viewport.dataset.slot === "scroll-area-viewport") {
                const distance = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight;
                const nearBottom = distance < 80;
                stickToBottom.current = nearBottom;
                setShowScrollBottom(distance > 200);
                if (nearBottom && unseenCount > 0) setUnseenCount(0);
              }
            }}
          >
            <div className="mx-auto flex w-full max-w-4xl flex-col px-4 py-4 sm:px-5">
              {!selectedId && <p className="py-12 text-center text-sm text-muted-foreground">Select a channel to start chatting.</p>}
              {selectedId && loadingMessages && <p role="status" className="py-12 text-center text-sm text-muted-foreground">Loading messages…</p>}
              {selectedId && !loadingMessages && loadError && <p role="alert" className="py-12 text-center text-sm text-destructive">{loadError}</p>}
              {selectedId && !loadingMessages && !loadError && messages.length === 0 && (
                <div className="mx-auto max-w-sm py-14 text-center">
                  <div className="mx-auto mb-3 grid size-10 place-items-center rounded-xl bg-accent text-primary">
                    <Hash className="size-5" aria-hidden="true" />
                  </div>
                  <p className="text-sm font-semibold text-foreground">
                    {selectedChannel ? `Welcome to #${channelDisplayName(selectedChannel)}` : "No messages yet"}
                  </p>
                  <p className="mt-1 text-xs leading-5 text-muted-foreground">
                    {canWrite ? "Start the conversation or share a live link to project work." : "No messages have been posted in this channel yet."}
                  </p>
                </div>
              )}

              {hasOlderMessages && (
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="mb-4 self-center"
                  disabled={loadingOlderMessages}
                  onClick={() => void loadOlderMessages()}
                >
                  {loadingOlderMessages ? "Loading…" : "Load older messages"}
                </Button>
              )}
              {olderMessagesError && <p role="alert" className="mb-3 text-center text-xs text-destructive">{olderMessagesError}</p>}

              {messages.map((m, idx) => {
                const prev = idx > 0 ? messages[idx - 1] : undefined;
                const next = idx < messages.length - 1 ? messages[idx + 1] : undefined;
                const showDate = !prev || !sameDay(prev.createdAt, m.createdAt);
                const grouped = !showDate && isGrouped(prev, m);
                const groupedNext = next ? sameDay(m.createdAt, next.createdAt) && isGrouped(m, next) : false;
                const isGroupStart = !grouped;
                const isGroupEnd = !groupedNext;
                const own = m.author.id === currentUserId;
                const timeText = format(new Date(m.createdAt), "h:mm a");
                const shortTime = format(new Date(m.createdAt), "h:mm");
                const radiusClass = bubbleRadiusClass(own, isGroupStart, isGroupEnd);
                const statusIcon = own ? (
                  <span
                    className="inline-flex shrink-0 items-center text-muted-foreground"
                    title={m.failed ? "Failed to send" : m.pending ? "Sending" : "Sent"}
                    aria-label={m.failed ? "Failed to send" : m.pending ? "Sending" : "Sent"}
                  >
                    {m.failed ? (
                      <AlertCircle className="size-3 text-destructive" />
                    ) : m.pending ? (
                      <Clock className="size-3 animate-pulse" />
                    ) : (
                      <Check className="size-3 text-primary" />
                    )}
                  </span>
                ) : null;
                const copyButton = m.content ? (
                  <button
                    type="button"
                    onClick={() => void copyMessage(m.id, m.content)}
                    aria-label={copiedId === m.id ? "Copied" : "Copy message"}
                    title={copiedId === m.id ? "Copied" : "Copy"}
                    className="inline-flex size-6 shrink-0 items-center justify-center rounded-md border border-border bg-card text-muted-foreground opacity-0 shadow-xs transition-opacity hover:bg-muted hover:text-foreground focus-visible:opacity-100 focus-visible:outline-2 focus-visible:outline-ring group-hover:opacity-100"
                  >
                    {copiedId === m.id ? <Check className="size-3 text-primary" /> : <Copy className="size-3" />}
                  </button>
                ) : null;

                return (
                  <div key={m.id}>
                    {showDate && (
                      <div className="my-4 flex items-center gap-3 first:mt-0">
                        <span className="h-px flex-1 bg-border/80" aria-hidden="true" />
                        <span className="rounded-full border border-border bg-muted/40 px-2.5 py-0.5 text-xs font-medium text-muted-foreground">
                          {formatDayLabel(m.createdAt)}
                        </span>
                        <span className="h-px flex-1 bg-border/80" aria-hidden="true" />
                      </div>
                    )}

                    {own ? (
                      <div className={`group flex flex-col items-end ${isGroupStart ? "mt-3" : "mt-0.5"}`}>
                        <div className="flex max-w-[85%] items-center justify-end gap-1.5 sm:max-w-[72%]">
                          <div className="hidden shrink-0 items-center gap-1 sm:flex">
                            {!isGroupEnd && (
                              <span className="text-[11px] tabular-nums text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
                                {shortTime}
                              </span>
                            )}
                            {copyButton}
                          </div>
                          <div className="flex min-w-0 flex-col items-end gap-1.5">
                            {m.content && (
                              <div
                                className={`${radiusClass} bg-primary px-3.5 py-2 text-primary-foreground shadow-xs ${m.failed ? "ring-2 ring-destructive/70" : ""}`}
                              >
                                <MessageContent content={m.content} own />
                              </div>
                            )}

                            {m.document && (
                              <div className="w-full max-w-sm">
                                <LinkedRecordRow
                                  compact
                                  kind="document"
                                  title={m.document.title || "Untitled document"}
                                  href={`/dashboard/documents/${encodeURIComponent(m.document.id)}`}
                                  onNavigate={guardWorkLink}
                                />
                              </div>
                            )}
                            {m.work && (
                              <div className="w-full max-w-sm">
                                <LinkedRecordRow
                                  compact
                                  kind={m.work.kind}
                                  title={m.work.title || "Untitled item"}
                                  href={`/dashboard/${m.work.kind === "task" ? "tasks?task=" : "decisions?decision="}${encodeURIComponent(m.work.id)}`}
                                  onNavigate={guardWorkLink}
                                />
                              </div>
                            )}
                            {!m.content && !m.document && !m.work && (
                              <div className="rounded-2xl border border-border bg-secondary px-3.5 py-2 text-sm text-muted-foreground">
                                Shared item no longer available
                              </div>
                            )}
                          </div>
                        </div>

                        {(isGroupEnd || m.pending || m.failed) && (
                          <div className="mt-1 flex items-center gap-1.5 text-[11px] tabular-nums text-muted-foreground">
                            {m.failed && (
                              <button
                                type="button"
                                onClick={() => retryMessage(m)}
                                className="mr-1 inline-flex items-center gap-1 rounded font-medium text-destructive underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring"
                              >
                                <RotateCcw className="size-3" aria-hidden="true" />
                                Retry sending
                              </button>
                            )}
                            {isGroupEnd && <span>{timeText}</span>}
                            {statusIcon}
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className={`group flex items-start gap-2.5 ${isGroupStart ? "mt-3" : "mt-0.5"}`}>
                        {isGroupStart ? (
                          <Avatar className="mt-0.5 size-8 shrink-0">
                            <AvatarImage src={m.author.image ?? undefined} alt="" />
                            <AvatarFallback className="bg-accent text-xs font-semibold text-accent-foreground">
                              {(m.author.name ?? "?").charAt(0).toUpperCase()}
                            </AvatarFallback>
                          </Avatar>
                        ) : (
                          <span className="w-8 shrink-0" aria-hidden="true" />
                        )}

                        <div className="flex max-w-[85%] min-w-0 flex-col items-start gap-1 sm:max-w-[72%]">
                          {isGroupStart && (
                            <div className="flex flex-wrap items-baseline gap-x-2 gap-y-0.5 px-0.5">
                              <span className="text-xs font-semibold text-foreground">
                                {m.author.name ?? "Unknown"}
                              </span>
                              <span className="text-[11px] tabular-nums text-muted-foreground">{timeText}</span>
                            </div>
                          )}

                          <div className="flex max-w-full items-center gap-1.5">
                            <div className="flex min-w-0 flex-col items-start gap-1.5">
                              {m.content && (
                                <div
                                  className={`${radiusClass} border border-border/80 bg-secondary px-3.5 py-2 text-secondary-foreground shadow-xs`}
                                >
                                  <MessageContent content={m.content} own={false} />
                                </div>
                              )}

                              {m.document && (
                                <div className="w-full max-w-sm">
                                  <LinkedRecordRow
                                    compact
                                    kind="document"
                                    title={m.document.title || "Untitled document"}
                                    href={`/dashboard/documents/${encodeURIComponent(m.document.id)}`}
                                    onNavigate={guardWorkLink}
                                  />
                                </div>
                              )}
                              {m.work && (
                                <div className="w-full max-w-sm">
                                  <LinkedRecordRow
                                    compact
                                    kind={m.work.kind}
                                    title={m.work.title || "Untitled item"}
                                    href={`/dashboard/${m.work.kind === "task" ? "tasks?task=" : "decisions?decision="}${encodeURIComponent(m.work.id)}`}
                                    onNavigate={guardWorkLink}
                                  />
                                </div>
                              )}
                              {!m.content && !m.document && !m.work && (
                                <div className="rounded-2xl border border-border bg-secondary px-3.5 py-2 text-sm text-muted-foreground">
                                  Shared item no longer available
                                </div>
                              )}
                            </div>

                            <div className="hidden shrink-0 items-center gap-1 sm:flex">
                              {copyButton}
                              {!isGroupStart && (
                                <span className="text-[11px] tabular-nums text-muted-foreground opacity-0 transition-opacity group-hover:opacity-100">
                                  {shortTime}
                                </span>
                              )}
                            </div>
                          </div>
                        </div>
                      </div>
                    )}
                  </div>
                );
              })}
            </div>
          </ScrollArea>

          {(unseenCount > 0 || showScrollBottom) && (
            <button
              type="button"
              onClick={scrollToBottom}
              aria-label={unseenCount > 0 ? `Jump to ${unseenCount} new messages` : "Jump to latest message"}
              className={`absolute bottom-3 left-1/2 inline-flex -translate-x-1/2 items-center gap-1.5 rounded-full border shadow-md transition-all focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring ${
                unseenCount > 0
                  ? "border-border bg-primary px-3 py-1.5 text-xs font-semibold text-primary-foreground hover:opacity-95"
                  : "size-8 justify-center border-border bg-card text-muted-foreground hover:bg-muted hover:text-foreground"
              }`}
            >
              <ArrowDown className="size-3.5" aria-hidden="true" />
              {unseenCount > 0 && (
                <span>{unseenCount} new {unseenCount === 1 ? "message" : "messages"}</span>
              )}
            </button>
          )}
        </div>

        <div className="flex h-5 items-center px-5">
          {typingUsers.length > 0 && (
            <p className="inline-flex items-center gap-2 truncate text-xs text-muted-foreground" aria-live="polite">
              <span className="inline-flex items-center gap-0.5" aria-hidden="true">
                <span className="size-1 rounded-full bg-muted-foreground animate-bounce [animation-delay:-0.2s]" />
                <span className="size-1 rounded-full bg-muted-foreground animate-bounce [animation-delay:-0.1s]" />
                <span className="size-1 rounded-full bg-muted-foreground animate-bounce" />
              </span>
              <span className="truncate">
                {typingUsers.join(", ")} {typingUsers.length === 1 ? "is" : "are"} typing…
              </span>
            </p>
          )}
        </div>

        {canWrite ? (
          <div className="space-y-2 border-t border-border bg-muted/15 px-3 pb-3 pt-2.5 sm:px-4">
            {error && (
              <p role="alert" className="text-xs font-medium text-destructive">
                {error}
              </p>
            )}
            {attachment && (
              <div className="flex items-center gap-2 rounded-lg border border-border bg-background px-3 py-1.5 text-xs text-foreground">
                <FileText className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
                <span className="min-w-0 flex-1 truncate">
                  <span className="capitalize text-muted-foreground">{attachment.kind}:</span>{" "}
                  <span className="font-medium">{attachment.title}</span>
                </span>
                <button
                  type="button"
                  aria-label="Remove attached item"
                  onClick={() => { if (selectedId) setAttachments((current) => ({ ...current, [selectedId]: undefined })); }}
                  className="rounded p-0.5 text-muted-foreground hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                >
                  <X className="size-3.5" />
                </button>
              </div>
            )}
            <div className="flex items-end gap-2">
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="h-9 shrink-0 gap-1.5"
                disabled={!selectedChannel?.canAttach}
                onClick={() => setPickerOpen(true)}
                title={selectedChannel?.canAttach ? "Link a task, document, or decision" : "Open a project channel to link project work"}
              >
                <Link2 className="size-3.5" aria-hidden="true" />
                <span className="hidden sm:inline">Link work</span>
              </Button>
              <textarea
                ref={composerRef}
                rows={1}
                value={input}
                onChange={(e) => updateInput(e.target.value)}
                placeholder={selectedChannel ? `Message #${channelDisplayName(selectedChannel)}…` : "Type a message…"}
                aria-label="Message"
                maxLength={4000}
                disabled={!selectedId}
                enterKeyHint="send"
                className="max-h-40 min-h-9 w-full min-w-0 flex-1 resize-none rounded-lg border border-input bg-background px-3 py-2 text-sm leading-5 placeholder:text-muted-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40 disabled:cursor-not-allowed disabled:opacity-50"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); send(); }
                }}
              />
              <Button
                type="button"
                size="sm"
                className="h-9 shrink-0 px-3"
                onClick={send}
                disabled={!input.trim() && !attachment}
                aria-label="Send message"
              >
                <Send className="size-4" />
              </Button>
            </div>
            <div className="flex items-center justify-between gap-2">
              <p className="hidden text-xs text-muted-foreground sm:block">Enter to send · Shift+Enter for a new line · `code` &amp; links supported</p>
              {input.length >= 3600 && (
                <p
                  aria-live="polite"
                  className={`ml-auto text-xs tabular-nums ${input.length >= 3950 ? "font-medium text-destructive" : "text-muted-foreground"}`}
                >
                  {input.length}/4000
                </p>
              )}
            </div>
          </div>
        ) : (
          <div className="border-t border-border bg-muted/15 px-4 py-3 text-sm text-muted-foreground">
            {selectedId ? "You have read-only access to this channel." : "Select a channel to start a conversation."}
          </div>
        )}
      </div>

      {createOpen && (
        <CreateChannelDialog
          open={createOpen}
          setOpen={setCreateOpen}
          workspaceWrite={workspaceWrite}
          projects={projects}
          initialProjectId={projectContextId}
          lockProject={Boolean(projectContextId)}
          beforeCreate={(projectId) => !projectId || projectId === projectContextId || mayChangeContext()}
          onCreated={(channel) => {
            const project = projects.find((item) => item.id === channel.projectId);
            setChannels((current) => [...current, { ...channel, projectName: project?.name ?? null, canWrite: project ? project.canWrite : workspaceWrite, canAttach: project?.canViewWork ?? false }]);
            if (channel.projectId && channel.projectId !== projectContextId) void openProjectChannel(channel.projectId, channel.id, true);
            else selectChannel(channel.id);
          }}
        />
      )}
      <DocumentPicker
        channelId={selectedId}
        open={pickerOpen}
        onClose={() => setPickerOpen(false)}
        onSelect={(document) => { if (selectedId) setAttachments((current) => ({ ...current, [selectedId]: document })); }}
      />
    </div>
  );
}
