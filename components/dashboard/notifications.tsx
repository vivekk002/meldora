"use client";

import { announceContextChange } from "@/lib/context-change";

import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger } from "@/components/ui/dropdown-menu";

type Notification = { review?: string; id: string; readAt: string | null; actor: string; workspaceId: string | null; projectId?: string | null; workspace: string; type: string; title: string; href: string; source?: "app"; messageCount?: number };

function description(item: Notification) {
  switch (item.type) {
    case "INVITATION": return `You're invited to join ${item.workspace}`;
    case "TASK_CREATED": return `${item.actor} created a task: ${item.title}`;
    case "DOCUMENT_CREATED": return `${item.actor} created a document: ${item.title}`;
    case "TASK_ASSIGNED": return `${item.actor} assigned you to ${item.title}`;
    case "DOCUMENT_COMMENT": return `${item.actor} commented on ${item.title}`;
    case "TASK_STATUS": return `${item.actor} changed the status of a task: ${item.title}`;
    case "DECISION_REVIEW": return `${item.review} · ${item.title}`;
    case "DECISION_CREATED": return `${item.actor} created a decision: ${item.title || "Untitled decision"}`;
    case "DECISION_STATUS": return `${item.actor} changed a decision's status: ${item.title || "Untitled decision"}`;
    case "DOCUMENT_LINKED": return `${item.actor} linked a document: ${item.title}`;
    case "DOCUMENT_UPDATED": return `${item.actor} updated a document: ${item.title}`;
    case "MEMBER_JOINED": return `${item.actor} joined the workspace`;
    case "ROLE_CHANGED": return `${item.actor} changed your workspace role`;
    case "CHAT_MESSAGE": return (item.messageCount ?? 1) > 1 ? `${item.messageCount} new messages in #${item.title}` : `${item.actor} sent a message in #${item.title}`;
    default: return "New workspace activity";
  }
}

export function Notifications() {
  const router = useRouter();
  const [items, setItems] = useState<Notification[]>([]);
  const [unread, setUnread] = useState(0);
  const [error, setError] = useState(false);
  const [openError, setOpenError] = useState(false);
  const [loaded, setLoaded] = useState(false);
  const [page, setPage] = useState(0);
  const [hasMore, setHasMore] = useState(false);
  const refresh = useCallback(async () => {
    try {
      const response = await fetch(`/api/v1/notifications?page=${page}`, { cache: "no-store" });
      if (!response.ok) throw new Error();
      const data = await response.json();
      setItems(data.items); setUnread(data.unread); setHasMore(data.hasMore); setError(false);
    } catch { setError(true); } finally { setLoaded(true); }
  }, [page]);
  useEffect(() => {
    void refresh();
    const listener = () => void refresh();
    window.addEventListener("notifications:refresh", listener);
    const timer = window.setInterval(() => void refresh(), 30000);
    return () => { window.clearInterval(timer); window.removeEventListener("notifications:refresh", listener); };
  }, [refresh]);
  async function open(item: Notification) {
    if (!window.dispatchEvent(new Event("meldora:before-context-change", { cancelable: true }))) return;
    setOpenError(false);
    try {
      if (item.type === "INVITATION") { router.push(item.href); return; }
      const switchResponse = await fetch("/api/v1/workspace/active", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ workspaceId: item.workspaceId }) });
      if (!switchResponse.ok) throw new Error();
      announceContextChange();
      if (item.projectId) {
        const projectResponse = await fetch("/api/v1/projects/active", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ projectId: item.projectId, permission: item.type === "CHAT_MESSAGE" ? "view_chat" : "view_work" }) });
        if (!projectResponse.ok) throw new Error();
        announceContextChange();
      }
      if (item.type !== "CHAT_MESSAGE" && item.type !== "DECISION_REVIEW") {
        const response = await fetch("/api/v1/notifications", { method: "PATCH", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: item.id, source: item.source }) });
        if (!response.ok) throw new Error();
        await refresh();
      }
      window.location.assign(item.href);
    } catch { setOpenError(true); }
  }
  return <div className="relative"><DropdownMenu onOpenChange={(open) => { if (open) void refresh(); }}>
    <DropdownMenuTrigger asChild>
      <Button variant="ghost" size="icon" className="relative" aria-label={error ? "Notifications unavailable" : !loaded ? "Loading notifications" : `Notifications${unread ? `, ${unread} unread` : ", no unread notifications"}`}>
        <Bell className="size-5" aria-hidden="true" />
        {!error && loaded && unread > 0 && <span aria-hidden="true" className="absolute right-0 top-0 flex h-5 min-w-5 items-center justify-center rounded-full bg-red-600 px-1 text-[10px] font-semibold tabular-nums leading-none text-white ring-2 ring-background">{unread > 99 ? "99+" : unread}</span>}
      </Button>
    </DropdownMenuTrigger>
    <DropdownMenuContent align="end" className="w-80 max-w-[calc(100vw-2rem)]">
      <DropdownMenuLabel>Notifications</DropdownMenuLabel><DropdownMenuSeparator />
      {error && <div role="alert" className="px-2 py-3 text-sm text-destructive"><p>Could not load notifications. Check your connection and try again.</p><button type="button" className="mt-2 underline underline-offset-4" onClick={() => void refresh()}>Try again</button></div>}
      {!error && !loaded && <p className="px-2 py-3 text-sm text-muted-foreground">Loading...</p>}
      {!error && loaded && items.length === 0 && <p className="px-2 py-3 text-sm text-muted-foreground">No notifications yet.</p>}
      {!error && items.map((item) => <DropdownMenuItem key={item.id} onSelect={() => void open(item)} className="block whitespace-normal py-2">
        <span className={item.readAt ? "text-muted-foreground" : "font-medium"}>{description(item)}</span>
        <span className="block text-xs text-muted-foreground">{item.workspace}</span>
      </DropdownMenuItem>)}
      {(page > 0 || hasMore) && <div className="flex justify-between gap-2 border-t p-2"><Button type="button" size="sm" variant="outline" disabled={page === 0} onClick={() => setPage((current) => Math.max(0, current - 1))}>Newer</Button><Button type="button" size="sm" variant="outline" disabled={!hasMore} onClick={() => setPage((current) => current + 1)}>Older</Button></div>}
    </DropdownMenuContent>
  </DropdownMenu>{openError && <div role="alert" className="absolute right-0 top-full z-50 mt-2 w-80 max-w-[calc(100vw-2rem)] rounded-md border border-border bg-popover p-3 text-sm text-popover-foreground shadow-md"><p>This notification could not be opened. The item may no longer be available or you may have lost access. Refresh the page to update your workspace.</p><button type="button" className="mt-2 text-primary underline underline-offset-4" onClick={() => setOpenError(false)}>Dismiss</button></div>}</div>;
}
