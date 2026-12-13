"use client";

import { useEditor, EditorContent } from "@tiptap/react";
import StarterKit from "@tiptap/starter-kit";
import Link from "next/link";
import { ArrowLeft, Pencil } from "lucide-react";
import { Button } from "@/components/ui/button";

export default function DocumentReader({ id, title, content, author, updatedAt, canEdit }: { id: string; title: string; content: string; author: string; updatedAt: string; canEdit: boolean }) {
  const editor = useEditor({ extensions: [StarterKit], content, editable: false, immediatelyRender: false, editorProps: { attributes: { class: "prose prose-sm max-w-none min-h-40 focus:outline-none" } } });
  return <article className="space-y-6">
    <Link href="/dashboard/documents" className="inline-flex items-center gap-1 text-sm text-muted-foreground hover:text-primary"><ArrowLeft className="size-4" /> Back to documents</Link>
    <header className="flex flex-wrap items-start justify-between gap-4 border-b pb-6"><div className="min-w-0"><h1 className="break-words text-3xl font-semibold">{title || "Untitled document"}</h1><p className="mt-3 text-sm text-muted-foreground">By {author} · Updated {new Intl.DateTimeFormat("en", { dateStyle: "medium", timeStyle: "short", timeZone: "UTC" }).format(new Date(updatedAt))} UTC</p></div>{canEdit && <Button asChild variant="outline"><Link href={`/dashboard/documents/${encodeURIComponent(id)}?edit=1`}><Pencil className="size-4" /> Edit document</Link></Button>}</header>
    {content && content !== "<p></p>" ? <EditorContent editor={editor} className="min-h-40 rounded-lg border bg-card p-6" /> : <div className="rounded-lg border border-dashed p-6 text-sm text-muted-foreground">No written content yet.</div>}
  </article>;
}
