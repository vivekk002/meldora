"use client";

import { useEffect, useId, useState } from "react";
import { useRouter } from "next/navigation";
import { Search } from "lucide-react";
import { Input } from "@/components/ui/input";

type Item = { id: string; title: string; type: "Task" | "Document" | "Decision"; href: string };
type Response = { workspaceId: string | null; projectId: string | null; items: Item[] };

export function ProjectSearch({ workspaceId, projectId, projectName }: { workspaceId?: string; projectId?: string; projectName?: string }) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const [active, setActive] = useState(-1);
  const [result, setResult] = useState<{ query: string; items: Item[]; error?: boolean } | null>(null);
  const router = useRouter();
  const id = useId();
  const trimmed = query.trim();

  useEffect(() => {
    if (!open || trimmed.length < 2 || trimmed.length > 100 || !workspaceId || !projectId) return;
    const controller = new AbortController();
    const timer = window.setTimeout(async () => {
      try {
        const response = await fetch(`/api/v1/search/suggestions?q=${encodeURIComponent(trimmed)}`, { signal: controller.signal, cache: "no-store" });
        if (!response.ok) throw new Error("Search unavailable");
        const data: Response = await response.json();
        if (!controller.signal.aborted) setResult({ query: trimmed, items: data.workspaceId === workspaceId && data.projectId === projectId ? data.items : [] });
      } catch {
        if (!controller.signal.aborted) setResult({ query: trimmed, items: [], error: true });
      }
    }, 250);
    return () => { window.clearTimeout(timer); controller.abort(); };
  }, [open, trimmed, workspaceId, projectId]);

  const visible = open && trimmed.length >= 2 && trimmed.length <= 100;
  const current = result?.query === trimmed ? result : null;
  const items = current?.items ?? [];
  function go(item: Item) {
    setOpen(false);
    setActive(-1);
    setQuery("");
    router.push(item.href);
  }
  return <form action="/dashboard/search" method="get" className="relative min-w-0 w-full max-w-sm" onBlur={(event) => { if (!event.currentTarget.contains(event.relatedTarget)) { setOpen(false); setActive(-1); setResult(null); } }}>
    <div className="relative">
      <button type="submit" aria-label="Search current project" className="absolute inset-y-0 left-0 flex w-10 items-center justify-center rounded-l-md text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"><Search className="h-4 w-4" aria-hidden="true" /></button>
      <Input type="search" name="q" placeholder={projectName ? `Search ${projectName}...` : "Search current project"} aria-label="Search tasks, documents and decisions in the current project" minLength={2} maxLength={100} enterKeyHint="search" className="h-9 pl-10 text-sm" value={query} role="combobox" aria-autocomplete="list" aria-expanded={visible && items.length > 0} aria-controls={visible && items.length > 0 ? `${id}-list` : undefined} aria-activedescendant={visible && active >= 0 && items[active] ? `${id}-item-${active}` : undefined} onFocus={() => { setResult(null); setOpen(true); }} onChange={event => { setQuery(event.target.value); setResult(null); setActive(-1); setOpen(true); }} onKeyDown={event => {
        if (event.key === "Escape") { event.preventDefault(); setOpen(false); setActive(-1); setResult(null); }
        else if (event.key === "ArrowDown" && items.length) { event.preventDefault(); setOpen(true); setActive(value => (value + 1) % items.length); }
        else if (event.key === "ArrowUp" && items.length) { event.preventDefault(); setOpen(true); setActive(value => value <= 0 ? items.length - 1 : value - 1); }
        else if (event.key === "Enter" && visible && active >= 0 && items[active]) { event.preventDefault(); go(items[active]); }
      }} />
    </div>
    {visible && <div className="fixed left-4 right-4 top-16 z-50 overflow-hidden rounded-lg border bg-popover text-popover-foreground shadow-lg sm:absolute sm:left-0 sm:right-0 sm:top-full sm:mt-2">
      <p className="px-3 pt-3 text-xs text-muted-foreground">Suggestions in the current project</p>
      {items.length > 0 && <ul id={`${id}-list`} role="listbox" aria-label="Search suggestions" className="p-1">
        {items.map((item, index) => <li id={`${id}-item-${index}`} role="option" aria-selected={index === active} key={`${item.type}-${item.id}`}><button type="button" tabIndex={-1} onMouseDown={event => event.preventDefault()} onClick={() => go(item)} onMouseEnter={() => setActive(index)} className={`flex w-full items-center justify-between gap-3 rounded-md px-2 py-2 text-left text-sm ${index === active ? "bg-accent" : "hover:bg-accent"}`}><span className="truncate">{item.title || "Untitled draft"}</span><span className="shrink-0 text-xs text-muted-foreground">{item.type}</span></button></li>)}
      </ul>}
      <p role="status" className="px-3 pb-3 pt-2 text-xs text-muted-foreground">{!workspaceId || !projectId ? "Choose an accessible project to search." : !current ? "Searching…" : current.error ? "Suggestions unavailable. Press Enter to search." : items.length === 0 ? "No suggestions. Press Enter for search details." : "Use arrow keys to select, or press Enter to see search results."}</p>
    </div>}
  </form>;
}
