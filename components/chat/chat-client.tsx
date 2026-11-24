"use client";

import { useEffect, useRef, useState, useCallback } from "react";
import { format } from "date-fns";
import { Plus, Send } from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import { ScrollArea } from "../ui/scroll-area";
import CreateChannelDialog from "./create-channel-dialog";

interface ChannelItem {
  id: string;
  name: string;
  description: string | null;
}

interface MessageItem {
  id: string;
  content: string;
  createdAt: string;
  author: { id: string; name: string | null; image: string | null };
}

export default function ChatClient({
  currentUserId,
  initialChannels,
}: {
  currentUserId: string;
  initialChannels: ChannelItem[];
}) {
  const [channels, setChannels] = useState<ChannelItem[]>(initialChannels);
  const [selectedId, setSelectedId] = useState<string | null>(
    initialChannels[0]?.id ?? null,
  );
  const [messages, setMessages] = useState<MessageItem[]>([]);
  const [input, setInput] = useState("");
  const [createOpen, setCreateOpen] = useState(false);
  const scrollRef = useRef<HTMLDivElement>(null);

  // Load initial messages for selected channel
  useEffect(() => {
    if (!selectedId) return;
    const cancelled = false;
    const load = async () => {
      const res = await fetch(`/api/v1/channels/${selectedId}/messages`);
      if (res.ok) {
        const data = await res.json();
        if (!cancelled) setMessages(data);
      }
    };
    load();
  }, [selectedId]);

  // Scroll to bottom when messages change
  useEffect(() => {
    scrollRef.current?.scrollIntoView({ behavior: "smooth" });
  }, [messages]);

  const reloadChannels = async () => {
    const res = await fetch("/api/v1/channels");
    if (res.ok) {
      const data = await res.json();
      setChannels(data);
    }
  };

  const send = useCallback(async () => {
    if (!selectedId || !input.trim()) return;
    const content = input.trim();
    setInput("");

    const res = await fetch(`/api/v1/channels/${selectedId}/messages`, {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ content }),
    });

    if (res.ok) {
      const reload = await fetch(`/api/v1/channels/${selectedId}/messages`);
      if (reload.ok) setMessages(await reload.json());
    }
  }, [selectedId, input]);

  const selectedChannel = channels.find((c) => c.id === selectedId);

  return (
    <div className="flex h-[calc(100vh-11rem)] border rounded-lg overflow-hidden bg-background">
      <div className="w-56 border-r flex flex-col shrink-0">
        <div className="p-3 border-b flex justify-between items-center">
          <span className="font-semibold text-sm">Channels</span>
          <Button
            variant="ghost"
            size="icon"
            onClick={() => setCreateOpen(true)}
            aria-label="New channel"
          >
            <Plus className="h-4 w-4" />
          </Button>
        </div>
        <ScrollArea className="flex-1">
          <div className="flex flex-col gap-1 p-2">
            {channels.map((c) => (
              <button
                key={c.id}
                type="button"
                onClick={() => setSelectedId(c.id)}
                className={`text-left px-3 py-2 rounded-md text-sm transition-colors ${
                  selectedId === c.id
                    ? "bg-primary/10 text-primary font-medium"
                    : "hover:bg-muted"
                }`}
              >
                # {c.name}
              </button>
            ))}
            {channels.length === 0 && (
              <p className="text-sm text-muted-foreground px-3 py-2">
                No channels yet.
              </p>
            )}
          </div>
        </ScrollArea>
      </div>

      <div className="flex-1 flex flex-col min-w-0">
        <div className="p-3 border-b">
          <span className="font-semibold text-sm">
            {selectedChannel ? `# ${selectedChannel.name}` : "Select a channel"}
          </span>
        </div>

        <ScrollArea className="flex-1">
          <div className="flex flex-col gap-4 p-4">
            {messages.length === 0 && (
              <p className="text-sm text-muted-foreground text-center py-8">
                No messages yet. Say hello!
              </p>
            )}
            {messages.map((m) => {
              const own = m.author.id === currentUserId;
              return (
                <div
                  key={m.id}
                  className={`flex items-start gap-2 ${
                    own ? "flex-row-reverse" : ""
                  }`}
                >
                  <Avatar className="h-8 w-8 shrink-0">
                    <AvatarImage src={m.author.image ?? undefined} />
                    <AvatarFallback>
                      {(m.author.name ?? "?").charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <div
                    className={`flex flex-col max-w-[70%] ${
                      own ? "items-end" : ""
                    }`}
                  >
                    <div
                      className={`flex items-center gap-2 ${
                        own ? "flex-row-reverse" : ""
                      }`}
                    >
                      <span className="text-xs font-medium">
                        {m.author.name ?? "Unknown"}
                      </span>
                      <span className="text-xs text-muted-foreground">
                        {format(new Date(m.createdAt), "MMM d, h:mm a")}
                      </span>
                    </div>
                    <div
                      className={`rounded-lg px-3 py-2 text-sm mt-1 break-words ${
                        own
                          ? "bg-primary text-primary-foreground"
                          : "bg-muted"
                      }`}
                    >
                      {m.content}
                    </div>
                  </div>
                </div>
              );
            })}
            <div ref={scrollRef} />
          </div>
        </ScrollArea>

        <div className="p-3 border-t flex gap-2">
          <Input
            value={input}
            onChange={(e) => setInput(e.target.value)}
            placeholder="Type a message..."
            onKeyDown={(e) => {
              if (e.key === "Enter") send();
            }}
          />
          <Button onClick={send} disabled={!input.trim()} aria-label="Send message">
            <Send className="h-4 w-4" />
          </Button>
        </div>
      </div>

      {createOpen && (
        <CreateChannelDialog
          open={createOpen}
          setOpen={setCreateOpen}
          onCreated={reloadChannels}
        />
      )}
    </div>
  );
}
