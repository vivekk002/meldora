"use client";

import { announceContextChange } from "@/lib/context-change";

import { useEffect, useLayoutEffect, useRef, useState, useCallback } from "react";
import { format } from "date-fns";
import { FileText, Menu, Paperclip, Plus, Send, X } from "lucide-react";
import { Button } from "../ui/button";
import { Badge } from "../ui/badge";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { ScrollArea } from "../ui/scroll-area";
import { LinkedRecordRow } from "../dashboard/linked-record-row";
import CreateChannelDialog from "./create-channel-dialog";
import { useAuth } from "@clerk/nextjs";
import { io, type Socket } from "socket.io-client";
import { DocumentPicker, type Attachment } from "./document-picker";
import { fillChatHistoryGap } from "@/lib/chat-history";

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

interface MessageItem {
  id: string;
  content: string;
  createdAt: string;
  pending?: boolean;
  author: { id: string; name: string | null; image: string | null };
  document: { id: string; title: string } | null;
  work: { id: string; title: string; kind: "task" | "decision" } | null;
}

export default function ChatClient({
  currentUserId,
  initialChannels,
  workspaceWrite,
  projects,
  initialChannelId,
  projectContextId,
}: {
  currentUserId: string;
  initialChannels: ChannelItem[];
  workspaceWrite: boolean;
  projects: { id: string; name: string; canManage: boolean; canWrite: boolean; canViewWork: boolean }[];
  initialChannelId?: string;
  projectContextId?: string;
}) {
  const [channels, setChannels] = useState<ChannelItem[]>(initialChannels);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialChannelId ?? (projectContextId ? initialChannels[0]?.id : initialChannels.find((channel) => !channel.projectId && channel.isDefault)?.id ?? initialChannels.find((channel) => !channel.projectId)?.id) ?? null,
  );
  const selectedChannel = channels.find((channel) => channel.id === selectedId);
  const canWrite = selectedChannel?.canWrite ?? false;
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [drafts, setDrafts] = useState<Record<string, string>>({});
  const input = selectedId ? drafts[selectedId] ?? "" : "";
  const [createOpen, setCreateOpen] = useState(false);
  const [error, setError] = useState("");
  const [navigationError, setNavigationError] = useState("");
  const [switchingContext, setSwitchingContext] = useState(false);
  const [inFlightSends, setInFlightSends] = useState(0);
  const sending = inFlightSends > 0;
  const [pickerOpen, setPickerOpen] = useState(false);
  const [attachments, setAttachments] = useState<Record<string, Attachment | undefined>>({});
  const attachment = selectedId ? attachments[selectedId] : undefined;
  const [typingUsers, setTypingUsers] = useState<string[]>([]);
  const composerRef = useRef<HTMLTextAreaElement>(null);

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
  const [hasOlderMessages, setHasOlderMessages] = useState(false);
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
  const historyLoadedRef = useRef(false);
  const hasOlderRef = useRef(false);
  const previousScrollRef = useRef<{ height: number; top: number } | null>(null);
  const messagesRef = useRef<MessageItem[]>([]);
  const readBoundary = useRef<{ through: string; since: string } | null>(null);

  useEffect(() => {
    if (!Object.values(drafts).some((draft) => draft.trim()) && !Object.values(attachments).some(Boolean)) return;
    const guard = (event: Event) => { if (!window.confirm("Your chat drafts have not been sent. Switch anyway?")) event.preventDefault(); };
    window.addEventListener("meldora:before-context-change", guard);
    return () => window.removeEventListener("meldora:before-context-change", guard);
  }, [drafts, attachments]);

  useLayoutEffect(() => { messagesRef.current = messages; }, [messages]);

  const markReadWhenCovered = useCallback((channelId: string, oldest: MessageItem | undefined, hasMore: boolean) => {
    const boundary = readBoundary.current;
    if (!boundary || (hasMore && (!oldest || oldest.createdAt > boundary.since))) return;
    readBoundary.current = null;
    void fetch("/api/v1/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ channelId, through: boundary.through }) })
      .then((response) => { if (response.ok) window.dispatchEvent(new Event("notifications:refresh")); else if (selectedRef.current === channelId && !readBoundary.current) readBoundary.current = boundary; })
      .catch(() => { if (selectedRef.current === channelId && !readBoundary.current) readBoundary.current = boundary; });
  }, []);

  const joinChannel = useCallback((socket: Socket | null, channelId: string | null, reloadOnJoin: boolean) => {
    if (!socket?.connected || !channelId) return;
    const joinVersion = ++joinGenerationRef.current;
    socket.emit("join", channelId, (result: { ok: boolean }) => {
      if (selectedRef.current !== channelId || joinVersion !== joinGenerationRef.current) return;
      if (!result.ok) {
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
      joinChannel(socket, selectedRef.current, true);
    });

    socket.on("message:changed", (event?: { messageId?: string }) => {
      const channelId = selectedRef.current;
      if (!channelId) return;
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
        if (!socket.active) retryTimer = setTimeout(() => socket.connect(), 5000);
      }
    });

    return () => {
      cancelled = true;
      if (retryTimer) clearTimeout(retryTimer);
      typingTimers.forEach(clearTimeout);
      socket.disconnect();
      if (socketRef.current === socket) socketRef.current = null;
    };
  }, [getToken, joinChannel]);

  // Reconcile durable message history and join room on channel change.
  useEffect(() => {
    selectedRef.current = selectedId;
    setMessages([]);
    setError("");
    setLoadError("");
    setHasOlderMessages(false);
    hasOlderRef.current = false;
    setLoadingOlderMessages(false);
    setOlderMessagesError("");
    historyLoadedRef.current = false;
    messagesRef.current = [];
    readBoundary.current = null;
    previousScrollRef.current = null;
    setChannelJoined(false);
    setTypingUsers([]);
    lastTypingRef.current = 0;
    setLoadingMessages(Boolean(selectedId));
    if (!selectedId) return;

    let cancelled = false;
    const controller = new AbortController();
    let requestVersion = 0;

    const load = async (channelId = selectedId, incremental = false) => {
      const version = ++requestVersion;
      const confirmed = messagesRef.current.filter((message) => !message.pending);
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
          if (messagesRef.current.length && data.length) {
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
              const pending = previous.filter((message) => message.pending);
              const merged = [...data, ...pending.filter((item) => !data.some((confirmedItem) => confirmedItem.id === item.id))];
              return JSON.stringify(previous) === JSON.stringify(merged) ? previous : merged;
            }
            if (!data.length) return previous;
            const merged = new Map(previous.map((message) => [message.id, message]));
            data.forEach((message) => merged.set(message.id, message));
            return [...merged.values()].sort((a, b) => a.createdAt.localeCompare(b.createdAt) || a.id.localeCompare(b.id));
          });
          setLoadError("");
          setLoadingMessages(false);
          const through = res.headers.get("X-Messages-Read-Through");
          const since = res.headers.get("X-Messages-Unread-Since");
          if (through && since) {
            readBoundary.current = { through, since };
            const oldest = messagesRef.current.find((m) => !m.pending) ?? data[0];
            markReadWhenCovered(channelId, oldest, hasOlderRef.current);
          }
        }
      } catch {
        if (!cancelled && version === requestVersion) {
          setLoadError("Unable to load messages. Reconnect or choose the channel again.");
          setLoadingMessages(false);
        }
      }
    };

    loadChannelRef.current = load;
    void load(selectedId, false);
    joinChannel(socketRef.current, selectedId, false);
    const reconciliationTimer = setInterval(() => void load(selectedId, true), 15000);

    return () => {
      cancelled = true;
      controller.abort();
      clearInterval(reconciliationTimer);
      if (loadChannelRef.current === load) loadChannelRef.current = undefined;
    };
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

  useLayoutEffect(() => {
    const viewport = scrollAreaRef.current?.querySelector<HTMLElement>('[data-slot="scroll-area-viewport"]');
    if (!viewport) return;
    if (previousScrollRef.current) {
      viewport.scrollTop = viewport.scrollHeight - previousScrollRef.current.height + previousScrollRef.current.top;
      previousScrollRef.current = null;
    } else if (stickToBottom.current) viewport.scrollTop = viewport.scrollHeight;
  }, [messages]);

  const mayChangeContext = () => window.dispatchEvent(new Event("meldora:before-context-change", { cancelable: true }));

  async function openProjectChannel(projectId: string, channelId: string, checked = false) {
    if (switchingContext || (!checked && !mayChangeContext())) return;
    setSwitchingContext(true); setNavigationError("");
    try {
      const response = await fetch("/api/v1/projects/active", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId, permission: "view_chat" }) });
      if (!response.ok) throw new Error();
      announceContextChange();
      window.location.assign(`/dashboard/chat?scope=project&project=${encodeURIComponent(projectId)}&channel=${encodeURIComponent(channelId)}`);
    } catch { setNavigationError("Could not open project chat. Check your access and try again."); setSwitchingContext(false); }
  }

  function guardWorkLink(event: React.MouseEvent<HTMLAnchorElement>) {
    if (event.button === 0 && !event.metaKey && !event.ctrlKey && !event.shiftKey && !event.altKey && !mayChangeContext()) event.preventDefault();
  }

  function openWorkspaceChat() {
    if (mayChangeContext()) window.location.assign("/dashboard/chat");
  }

  const selectChannel = (id: string) => {
    if (sending) return;
    if (id === selectedId) { setShowChannels(false); return; }
    selectedRef.current = id;
    setChannelJoined(false);
    setSelectedId(id);
    setShowChannels(false);
  };

  const loadOlderMessages = async () => {
    if (!selectedId || !messages.length || loadingOlderMessages) return;
    const channelId = selectedId;
    setLoadingOlderMessages(true);
    setOlderMessagesError("");
    try {
      const cursor = encodeURIComponent(messages[0].id);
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
      setMessages((current) => {
        const ids = new Set(current.map((message) => message.id));
        return [...older.filter((message) => !ids.has(message.id)), ...current];
      });
    } catch {
      if (selectedRef.current === channelId) setOlderMessagesError("Could not load older messages. Please try again.");
    } finally {
      if (selectedRef.current === channelId) setLoadingOlderMessages(false);
    }
  };

  const send = useCallback(async () => {
    if (!canWrite || !selectedId || (!input.trim() && !attachment) || !connected) return;
    const channelId = selectedId;
    const content = input.trim();
    const pendingAttachment = attachment;
    const sendingSocket = socketRef.current;
    const tempId = `optimistic-${Date.now()}-${Math.random().toString(36).slice(2)}`;
    const cachedAuthor = messagesRef.current.find((item) => item.author.id === currentUserId)?.author ?? { id: currentUserId, name: "You", image: null };
    const optimisticMessage: MessageItem = {
      id: tempId,
      content,
      createdAt: new Date().toISOString(),
      pending: true,
      author: cachedAuthor,
      document: pendingAttachment?.kind === "document" ? { id: pendingAttachment.id, title: pendingAttachment.title } : null,
      work: pendingAttachment && pendingAttachment.kind !== "document" ? { id: pendingAttachment.id, title: pendingAttachment.title, kind: pendingAttachment.kind } : null,
    };

    sendingSocket?.emit("typing", false);
    lastTypingRef.current = 0;
    stickToBottom.current = true;
    setDrafts((current) => current[channelId]?.trim() === content ? { ...current, [channelId]: "" } : current);
    setAttachments((current) => current[channelId]?.id === pendingAttachment?.id && current[channelId]?.kind === pendingAttachment?.kind ? { ...current, [channelId]: undefined } : current);
    setMessages((current) => [...current, optimisticMessage]);
    setInFlightSends((count) => count + 1);
    setError("");
    try {
      const res = await fetch(`/api/v1/channels/${channelId}/messages`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ content, ...(pendingAttachment ? { [`${pendingAttachment.kind}Id`]: pendingAttachment.id } : {}) }),
      });

      if (res.ok) {
        const message: MessageItem = await res.json();
        if (selectedRef.current === channelId) {
          setMessages((current) => {
            const withoutTemp = current.filter((item) => item.id !== tempId);
            return withoutTemp.some((item) => item.id === message.id) ? withoutTemp : [...withoutTemp, message];
          });
        }
      } else {
        if (selectedRef.current === channelId) {
          setMessages((current) => current.filter((item) => item.id !== tempId));
          setDrafts((current) => current[channelId] ? current : { ...current, [channelId]: content });
          if (pendingAttachment) setAttachments((current) => current[channelId] ? current : { ...current, [channelId]: pendingAttachment });
        }
        if (res.status === 403 || res.status === 404) {
          const body = await res.json().catch(() => null);
          setError(body?.error || "You can’t send messages in this channel.");
        } else {
          setError("Message could not be sent. Please try again.");
        }
      }
    } catch {
      if (selectedRef.current === channelId) {
        setMessages((current) => current.filter((item) => item.id !== tempId));
        setDrafts((current) => current[channelId] ? current : { ...current, [channelId]: content });
        if (pendingAttachment) setAttachments((current) => current[channelId] ? current : { ...current, [channelId]: pendingAttachment });
      }
      setError("Message could not be sent. Please try again.");
    } finally {
      setInFlightSends((count) => Math.max(0, count - 1));
    }
  }, [selectedId, input, connected, canWrite, attachment, currentUserId]);


  return (
    <div className="flex h-[calc(100dvh-6.25rem)] min-h-80 w-full max-w-7xl min-w-0 overflow-hidden rounded-xl border bg-card sm:h-[calc(100dvh-7rem)]">
      <div className={`${showChannels ? "flex w-full" : "hidden"} sm:flex sm:w-56 border-r flex-col shrink-0`}>
        <div className="border-b p-3">
          <h1 className="truncate text-sm font-semibold">{projectContextId ? "Project chat" : "Workspace chat"}</h1>
          <p className="mt-1 truncate text-xs text-muted-foreground">{projectContextId ? projects.find((project) => project.id === projectContextId)?.name : "Open to workspace members"}</p>
          {projectContextId && <button type="button" onClick={openWorkspaceChat} className="mt-3 text-left text-xs text-primary underline underline-offset-4">Open workspace chat</button>}
        </div>
        {navigationError && <p role="alert" className="px-3 pt-2 text-xs text-destructive">{navigationError}</p>}
        <ScrollArea className="flex-1">
          <div className="space-y-4 p-2">
            <section aria-label={projectContextId ? "Project conversations" : "Workspace conversations"}>
              {channels.filter((channel) => channel.isDefault && (projectContextId ? channel.projectId === projectContextId : !channel.projectId)).map((channel) => <button key={channel.id} type="button" onClick={() => selectChannel(channel.id)} disabled={sending || switchingContext} aria-current={selectedId === channel.id ? "true" : undefined} className={`block w-full rounded-md px-3 py-2 text-left text-sm ${selectedId === channel.id ? "bg-primary/10 font-medium text-primary" : "hover:bg-muted"}`}><span className="block">General chat</span>{channel.name.toLowerCase() !== "general" && <span className="block text-xs text-muted-foreground">#{channel.name}</span>}</button>)}
              {channels.some((channel) => !channel.isDefault && (projectContextId ? channel.projectId === projectContextId : !channel.projectId)) && <><h3 className="px-3 pb-1 pt-4 text-xs font-medium text-muted-foreground">Other channels</h3>{channels.filter((channel) => !channel.isDefault && (projectContextId ? channel.projectId === projectContextId : !channel.projectId)).map((channel) => <button key={channel.id} type="button" onClick={() => selectChannel(channel.id)} disabled={sending || switchingContext} aria-current={selectedId === channel.id ? "true" : undefined} className={`block w-full rounded-md px-3 py-2 text-left text-sm ${selectedId === channel.id ? "bg-primary/10 font-medium text-primary" : "hover:bg-muted"}`}># {channel.name}</button>)}</>}
              {(projectContextId ? projects.some((project) => project.id === projectContextId && project.canManage) : workspaceWrite || projects.some((project) => project.canManage)) && <Button variant="ghost" size="sm" className="mt-2 w-full justify-start text-muted-foreground" onClick={() => setCreateOpen(true)} disabled={sending || switchingContext}><Plus className="size-4" /> Add channel</Button>}
            </section>
            {!projectContextId && projects.some((project) => channels.some((channel) => channel.projectId === project.id)) && <section aria-label="Project chats"><h3 className="px-3 pb-1 pt-2 text-xs font-medium text-muted-foreground">Project chats</h3>{projects.map((project) => {
              const projectChannels = channels.filter((channel) => channel.projectId === project.id);
              const primary = projectChannels.find((channel) => channel.isDefault);
              if (!primary) return null;
              return <div key={project.id}><button type="button" onClick={() => void openProjectChannel(project.id, primary.id)} disabled={sending || switchingContext} className="block w-full break-words rounded-md px-3 py-2 text-left text-sm hover:bg-muted">{project.name}</button>{projectChannels.some((channel) => !channel.isDefault) && <details className="px-3 pb-2"><summary className="cursor-pointer text-xs text-muted-foreground">Other channels</summary>{projectChannels.filter((channel) => !channel.isDefault).map((channel) => <button key={channel.id} type="button" onClick={() => void openProjectChannel(project.id, channel.id)} disabled={sending || switchingContext} className="block w-full rounded-md px-2 py-2 text-left text-sm hover:bg-muted"># {channel.name}</button>)}</details>}</div>;
            })}</section>}
          </div>
        </ScrollArea>
      </div>

      <div className={`${showChannels ? "hidden" : "flex"} sm:flex flex-1 flex-col min-w-0`}>
        <div className="p-3 border-b flex items-center gap-2">
          <Button type="button" variant="ghost" size="icon" className="sm:hidden" aria-label="Show channels" onClick={() => setShowChannels(true)}><Menu className="size-4" /></Button>
          <div className="min-w-0 flex-1"><p className="truncate text-sm font-semibold">{selectedChannel ? selectedChannel.isDefault ? (selectedChannel.projectId ? "Project chat" : "Workspace chat") : `# ${selectedChannel.name}` : "Select a conversation"}</p>{selectedChannel && <p className="mt-1 text-xs text-muted-foreground">{selectedChannel.projectId ? `Project: ${selectedChannel.projectName} - Visible to workspace admins and project members with chat access` : "Workspace chat - Visible to all workspace members"}</p>}</div>
          {selectedId && !connected && <span className="inline-flex items-center gap-1.5 text-xs text-muted-foreground"><span aria-hidden="true" className="size-1.5 rounded-full bg-copper" />Connecting to live chat...</span>}
        </div>

        <ScrollArea ref={scrollAreaRef} className="flex-1 min-h-0" onScrollCapture={(event) => {
          const viewport = event.target as HTMLElement;
          if (viewport.dataset.slot === "scroll-area-viewport") stickToBottom.current = viewport.scrollHeight - viewport.scrollTop - viewport.clientHeight < 80;
        }}>
          <div className="flex flex-col gap-1 p-4">
            {!selectedId && <p className="text-sm text-muted-foreground text-center py-8">Select a channel to start chatting.</p>}
            {selectedId && loadingMessages && <p className="text-sm text-muted-foreground text-center py-8">Loading messages...</p>}
            {selectedId && !loadingMessages && loadError && <p role="alert" className="text-sm text-destructive text-center py-8">{loadError}</p>}
            {selectedId && !loadingMessages && !loadError && messages.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-8">
                {canWrite ? "No messages yet. Say hello!" : "No messages yet."}
              </p>
            )}
            {hasOlderMessages && <Button type="button" variant="outline" size="sm" className="mb-2 self-center" disabled={loadingOlderMessages} onClick={() => void loadOlderMessages()}>{loadingOlderMessages ? "Loading..." : "Load older messages"}</Button>}
            {olderMessagesError && <p role="alert" className="text-sm text-destructive text-center">{olderMessagesError}</p>}
            {messages.map((m) => {
              const own = m.author.id === currentUserId;
              return (
                <div
                  key={m.id}
                  className="-mx-2 flex items-start gap-3 rounded-lg px-2 py-2 transition-colors hover:bg-muted/35"
                >
                  <Avatar className="mt-0.5 size-8 shrink-0">
                    <AvatarImage src={m.author.image ?? undefined} alt="" />
                    <AvatarFallback>
                      {(m.author.name ?? "?").charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-baseline gap-2">
                      <span className="text-sm font-semibold text-foreground">
                        {m.author.name ?? "Unknown"}
                      </span>
                      {own && (
                        <Badge variant="outline" className="px-1.5 py-0 text-[10px] text-muted-foreground">
                          You
                        </Badge>
                      )}
                      <span className="text-xs tabular-nums text-muted-foreground">
                        {m.pending ? "Sending..." : format(new Date(m.createdAt), "MMM d, h:mm a")}
                      </span>
                    </div>
                    {m.content && (
                      <p className="mt-1 whitespace-pre-wrap break-words text-sm leading-6 text-foreground">
                        {m.content}
                      </p>
                    )}
                    {m.document && (
                      <div className="mt-2 max-w-md">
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
                      <div className="mt-2 max-w-md">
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
                      <p className="mt-1 text-sm text-muted-foreground">Shared item no longer available</p>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </ScrollArea>

        {typingUsers.length > 0 && <p className="px-4 py-1 text-xs text-muted-foreground" aria-live="polite">{typingUsers.join(", ")} {typingUsers.length === 1 ? "is" : "are"} typing...</p>}
        {canWrite ? (
          <div className="space-y-2 border-t bg-muted/20 p-3">
            {error && <span role="status" className="block text-sm text-destructive">{error}</span>}
            {selectedId && !connected && (
              <p role="status" className="flex items-center gap-1.5 text-xs text-muted-foreground">
                <span aria-hidden="true" className="size-1.5 rounded-full bg-copper" />
                Send activates as soon as live chat finishes connecting.
              </p>
            )}
            {attachment && <div className="flex items-center gap-2 rounded-md border border-border bg-background px-2.5 py-1.5 text-sm text-muted-foreground"><FileText className="size-4 shrink-0" /><span className="min-w-0 flex-1 truncate">{attachment.kind === "document" ? "Document" : attachment.kind === "task" ? "Task" : "Decision"}: {attachment.title}</span><button type="button" aria-label="Remove attached item" onClick={() => { if (selectedId) setAttachments((current) => ({ ...current, [selectedId]: undefined })); }} className="rounded p-0.5 hover:bg-muted hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"><X className="size-4" /></button></div>}
            <div className="flex items-end gap-2">
              <Button type="button" variant="outline" size="icon" disabled={!selectedChannel?.canAttach} onClick={() => setPickerOpen(true)} aria-label="Attach project work" title={selectedChannel?.canAttach ? "Attach project work" : "Project work can only be shared in its project channel"}><Paperclip className="size-4" /></Button>
              <textarea
                ref={composerRef}
                rows={1}
                value={input}
                onChange={(e) => updateInput(e.target.value)}
                placeholder="Type a message..."
                aria-label="Message"
                maxLength={4000}
                disabled={!selectedId}
                enterKeyHint="send"
                className="max-h-40 min-h-9 w-full min-w-0 flex-1 resize-none rounded-md border border-input bg-background px-3 py-2 text-sm leading-5 placeholder:text-muted-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/50 disabled:cursor-not-allowed disabled:opacity-50"
                onKeyDown={(e) => {
                  if (e.key === "Enter" && !e.shiftKey && !e.nativeEvent.isComposing) { e.preventDefault(); void send(); }
                }}
              />
              <Button onClick={send} disabled={(!input.trim() && !attachment) || !connected} aria-label="Send message">
                <Send className="h-4 w-4" />
              </Button>
            </div>
            <p className="hidden text-[11px] text-muted-foreground sm:block">Enter to send · Shift+Enter for a new line</p>
          </div>
        ) : (
          <div className="border-t p-3 text-sm text-muted-foreground">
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
          onCreated={(channel) => { const project = projects.find((item) => item.id === channel.projectId); setChannels((current) => [...current, { ...channel, projectName: project?.name ?? null, canWrite: project ? project.canWrite : workspaceWrite, canAttach: project?.canViewWork ?? false }]); if (channel.projectId && channel.projectId !== projectContextId) void openProjectChannel(channel.projectId, channel.id, true); else selectChannel(channel.id); }}
        />
      )}
      <DocumentPicker channelId={selectedId} open={pickerOpen} onClose={() => setPickerOpen(false)} onSelect={(document) => { if (selectedId) setAttachments((current) => ({ ...current, [selectedId]: document })); }} />
    </div>
  );
}
