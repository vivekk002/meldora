"use client";

import { useEffect, useState, useRef } from "react";
import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "next/link";
import {
  Bold,
  Italic,
  List,
  ListOrdered,
  Heading1,
  Heading2,
  Quote,
  Code,
  Undo,
  Redo,
  ArrowLeft,
} from "lucide-react";
import { Button } from "../ui/button";
import { Input } from "../ui/input";

const AUTOSAVE_DELAY_MS = 5000;

interface DocumentEditorProps {
  documentId: string;
  initialTitle: string;
  initialContent: string;
  canWrite: boolean;
  author: string;
  updatedAt: string;
}

export default function DocumentEditor({
  documentId,
  initialTitle,
  initialContent,
  canWrite,
  author,
  updatedAt,
}: DocumentEditorProps) {
  const [title, setTitle] = useState(initialTitle);
  const [status, setStatus] = useState<"saved" | "unsaved" | "saving" | "error" | "conflict">("saved");
  const [lastSaved, setLastSaved] = useState(updatedAt);
  const [, setSelectionVersion] = useState(0);
  const saveTimeoutRef = useRef<NodeJS.Timeout | null>(null);
  const latest = useRef({ title: initialTitle, content: initialContent, version: 0 });
  const savedVersion = useRef(0);
  const serverVersion = useRef(updatedAt);
  const lastChangeAt = useRef(0);
  const conflict = useRef(false);
  const inFlight = useRef(false);
  const mounted = useRef(true);
  const flushRef = useRef<() => Promise<void>>(async () => {});

  flushRef.current = async () => {
    if (inFlight.current || latest.current.version === savedVersion.current || !canWrite || conflict.current) return;
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    const snapshot = { ...latest.current };
    inFlight.current = true;
    if (mounted.current) setStatus("saving");
    try {
      const response = await fetch(`/api/v1/documents/${documentId}`, { method: "PUT", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ title: snapshot.title, content: snapshot.content, expectedUpdatedAt: serverVersion.current }) });
      if (response.status === 409) { conflict.current = true; if (mounted.current) setStatus("conflict"); inFlight.current = false; return; }
      if (!response.ok) throw new Error("Save failed");
      const result = await response.json();
      serverVersion.current = result.updatedAt;
      savedVersion.current = snapshot.version;
      if (mounted.current) { setLastSaved(result.updatedAt); setStatus(latest.current.version === snapshot.version ? "saved" : "unsaved"); }
    } catch {
      if (mounted.current) setStatus("error");
      inFlight.current = false;
      return;
    }
    inFlight.current = false;
    if (mounted.current && latest.current.version !== savedVersion.current) {
      if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
      const remaining = Math.max(0, AUTOSAVE_DELAY_MS - (Date.now() - lastChangeAt.current));
      saveTimeoutRef.current = setTimeout(() => void flushRef.current(), remaining);
    }
  };

  function scheduleSave(update: Partial<{ title: string; content: string }>) {
    latest.current = { ...latest.current, ...update, version: latest.current.version + 1 };
    lastChangeAt.current = Date.now();
    setStatus(conflict.current ? "conflict" : "unsaved");
    if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current);
    saveTimeoutRef.current = setTimeout(() => void flushRef.current(), AUTOSAVE_DELAY_MS);
  }

  const editor = useEditor({
    extensions: [StarterKit],
    content: initialContent,
    editable: canWrite,
    immediatelyRender: false,
    onUpdate: ({ editor: current }) => scheduleSave({ content: current.getHTML() }),
    onSelectionUpdate: () => setSelectionVersion((value) => value + 1),
    editorProps: {
      attributes: {
        role: "textbox",
        "aria-label": "Document content",
        "aria-multiline": "true",
        "aria-readonly": String(!canWrite),
        class: "prose prose-sm max-w-none min-h-[60vh] p-5 sm:p-8 focus-visible:outline-2 focus-visible:-outline-offset-2 focus-visible:outline-ring [&_.ProseMirror]:outline-none [&_.ProseMirror]:min-h-[60vh]",
      },
    },
  });

  useEffect(() => {
    mounted.current = true;
    const beforeUnload = (event: BeforeUnloadEvent) => {
      if (latest.current.version !== savedVersion.current || inFlight.current) { event.preventDefault(); event.returnValue = ""; }
    };
    const beforeNavigation = (event: MouseEvent) => {
      if (event.defaultPrevented || event.button !== 0 || event.metaKey || event.ctrlKey || event.shiftKey || event.altKey) return;
      const link = (event.target as Element | null)?.closest("a[href]") as HTMLAnchorElement | null;
      if (!link || link.target === "_blank" || link.hasAttribute("download") || link.origin !== window.location.origin || link.href === window.location.href) return;
      if ((latest.current.version !== savedVersion.current || inFlight.current) && !window.confirm("Your changes are not saved yet. Leave this page?")) { event.preventDefault(); event.stopPropagation(); }
    };
    const beforeContextChange = (event: Event) => {
      if ((latest.current.version !== savedVersion.current || inFlight.current) && !window.confirm("Your document changes are not saved yet. Switch anyway?")) event.preventDefault();
    };
    window.addEventListener("meldora:before-context-change", beforeContextChange);
    window.addEventListener("beforeunload", beforeUnload);
    document.addEventListener("click", beforeNavigation, true);
    return () => { mounted.current = false; window.removeEventListener("beforeunload", beforeUnload); window.removeEventListener("meldora:before-context-change", beforeContextChange); document.removeEventListener("click", beforeNavigation, true); if (saveTimeoutRef.current) clearTimeout(saveTimeoutRef.current); };
  }, []);

  if (!editor) {
    return <p className="text-muted-foreground">Loading editor…</p>;
  }

  const toolbarButton =
    "p-1.5 rounded hover:bg-primary/10 hover:text-primary transition-colors aria-pressed:bg-primary/10 aria-pressed:text-primary focus-visible:outline-2 focus-visible:outline-ring";

  return (
    <div className="flex flex-col gap-5">
      <Link href={`/dashboard/documents/${encodeURIComponent(documentId)}`} className="inline-flex w-fit items-center gap-1 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="size-4" /> View document</Link>
      <div className="flex flex-col gap-3 border-b border-border pb-5">
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-sm text-muted-foreground"><span>By {author}</span><span className="tabular-nums">Updated {new Intl.DateTimeFormat(undefined, { dateStyle: "medium", timeStyle: "short" }).format(new Date(lastSaved))}</span>{!canWrite && <span>Read-only</span>}</div>
        <div className="flex items-center gap-3">
          <Input
            value={title}
            onChange={(e) => { setTitle(e.target.value); scheduleSave({ title: e.target.value }); }}
            className="text-xl font-semibold h-11"
            placeholder="Untitled document"
            readOnly={!canWrite}
          />
          {canWrite && <Button onClick={() => void flushRef.current()} disabled={status === "saving" || status === "saved" || status === "conflict"}>
            {status === "saving" ? "Saving..." : status === "error" ? "Retry save" : "Save"}
          </Button>}
        </div>
        {canWrite && <p role={status === "error" || status === "conflict" ? "alert" : "status"} className={`text-sm ${status === "error" || status === "conflict" ? "text-destructive" : "text-muted-foreground"}`}>{status === "saved" ? "Saved" : status === "saving" ? "Saving changes..." : status === "conflict" ? "This document changed elsewhere. Copy your changes, then reload to see the latest version." : status === "error" ? "Could not save your changes. Retry before leaving." : "Unsaved changes"}</p>}
      </div>

      <div className="overflow-hidden rounded-xl border border-border bg-card">
        {canWrite && <div className="flex flex-wrap items-center gap-1 border-b border-border bg-muted/30 px-3 py-2">
          <button
            type="button"
            className={toolbarButton}
            onClick={() => editor.chain().focus().toggleBold().run()}
            aria-label="Bold"
            aria-pressed={editor.isActive("bold")}
          >
            <Bold className="h-4 w-4" />
          </button>
          <button
            type="button"
            className={toolbarButton}
            onClick={() => editor.chain().focus().toggleItalic().run()}
            aria-label="Italic"
            aria-pressed={editor.isActive("italic")}
          >
            <Italic className="h-4 w-4" />
          </button>
          <button
            type="button"
            className={toolbarButton}
            onClick={() => editor.chain().focus().toggleHeading({ level: 1 }).run()}
            aria-label="Heading 1"
            aria-pressed={editor.isActive("heading", { level: 1 })}
          >
            <Heading1 className="h-4 w-4" />
          </button>
          <button
            type="button"
            className={toolbarButton}
            onClick={() => editor.chain().focus().toggleHeading({ level: 2 }).run()}
            aria-label="Heading 2"
            aria-pressed={editor.isActive("heading", { level: 2 })}
          >
            <Heading2 className="h-4 w-4" />
          </button>
          <button
            type="button"
            className={toolbarButton}
            onClick={() => editor.chain().focus().toggleBulletList().run()}
            aria-label="Bullet list"
            aria-pressed={editor.isActive("bulletList")}
          >
            <List className="h-4 w-4" />
          </button>
          <button
            type="button"
            className={toolbarButton}
            onClick={() => editor.chain().focus().toggleOrderedList().run()}
            aria-label="Ordered list"
            aria-pressed={editor.isActive("orderedList")}
          >
            <ListOrdered className="h-4 w-4" />
          </button>
          <button
            type="button"
            className={toolbarButton}
            onClick={() => editor.chain().focus().toggleBlockquote().run()}
            aria-label="Blockquote"
            aria-pressed={editor.isActive("blockquote")}
          >
            <Quote className="h-4 w-4" />
          </button>
          <button
            type="button"
            className={toolbarButton}
            onClick={() => editor.chain().focus().toggleCodeBlock().run()}
            aria-label="Code block"
            aria-pressed={editor.isActive("codeBlock")}
          >
            <Code className="h-4 w-4" />
          </button>
          <span className="w-px h-5 bg-border mx-1" />
          <button
            type="button"
            className={toolbarButton}
            onClick={() => editor.chain().focus().undo().run()}
            aria-label="Undo"
          >
            <Undo className="h-4 w-4" />
          </button>
          <button
            type="button"
            className={toolbarButton}
            onClick={() => editor.chain().focus().redo().run()}
            aria-label="Redo"
          >
            <Redo className="h-4 w-4" />
          </button>
        </div>}

        <EditorContent
          editor={editor}
          className="prose prose-sm max-w-none min-h-[60vh] p-5 sm:p-8 focus:outline-none [&_.ProseMirror]:outline-none [&_.ProseMirror]:min-h-[60vh]"
        />
      </div>
    </div>
  );
}
