"use client";

import { useRef, useState } from "react";
import { maxImportCount, maxMarkdownBytes, parseMarkdownFile, type ImportedDecision } from "@/lib/decision-markdown";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from "@/components/ui/dialog";

export function ImportDecision({ disabled, onImport }: { disabled: boolean; onImport: (draft: ImportedDecision[]) => void }) {
  const [open, setOpen] = useState(false);
  const [drafts, setDrafts] = useState<ImportedDecision[]>([]);
  const [error, setError] = useState("");
  const selection = useRef(0);

  async function preview(list?: FileList | null) {
    const current = ++selection.current;
    setDrafts([]);
    setError("");
    if (!list?.length) return;
    const files = Array.from(list);
    try {
      if (files.length > maxImportCount || files.reduce((n, f) => n + f.size, 0) > 2 * 1024 * 1024) throw new Error("Select up to 25 files totaling 2 MB or less.");
      const entries: ImportedDecision[] = [];
      for (const file of files) {
        if (!/\.(md|markdown)$/i.test(file.name)) throw new Error("Choose Markdown files.");
        try {
          const text = new TextDecoder("utf-8", { fatal: true }).decode(await file.arrayBuffer());
          if (file.size > maxMarkdownBytes && !text.startsWith("<!-- Meldora decision log -->")) throw new Error("Individual decisions must fit in 256 KB.");
          entries.push(...parseMarkdownFile(text));
        } catch (err) { throw new Error(file.name + " · " + (err instanceof Error ? err.message : "Could not read the file.")); }
        if (entries.length > maxImportCount) throw new Error("Import up to 25 decisions at once.");
      }
      if (selection.current === current) setDrafts(entries);
    } catch (err) {
      if (selection.current === current) setError(err instanceof Error ? err.message : "Could not read the file.");
    }
  }

  return <Dialog open={open} onOpenChange={value => { setOpen(value); void preview(); }}>
    <DialogTrigger asChild><Button size="sm" variant="outline" disabled={disabled}>Import Markdown</Button></DialogTrigger>
    <DialogContent className="max-h-[90dvh] space-y-4 overflow-y-auto">
      <DialogHeader>
        <DialogTitle>Import decisions</DialogTitle>
        <DialogDescription>Choose up to 25 Markdown decisions (256 KB each) or a Meldora project log, up to 2 MB total. Each record creates a new draft owned by you. Status, people and links won’t be copied.</DialogDescription>
      </DialogHeader>
      <Input type="file" multiple accept=".md,.markdown" aria-label="Markdown file" onChange={event => void preview(event.target.files)} />
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}
      {drafts.map((draft, index) => <dl key={index} className="space-y-3 break-words rounded-lg border p-4 text-sm">
        {Object.entries({ Title: draft.title, Question: draft.question, Context: draft.context, Alternatives: draft.alternatives?.join("\n"), Decision: draft.outcome, Rationale: draft.rationale, "Effective date": draft.effectiveDate, "Review date": draft.reviewDate }).map(([name, value]) => value && <div key={name}>
          <dt className="font-medium">{name}</dt><dd className="whitespace-pre-wrap text-muted-foreground">{value}</dd>
        </div>)}
      </dl>)}
      <DialogFooter>
        <Button variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
        <Button disabled={disabled || !drafts.length} onClick={() => { if (drafts.length) { setOpen(false); onImport(drafts); } }}>{drafts.length > 1 ? `Create ${drafts.length} drafts` : "Create draft"}</Button>
      </DialogFooter>
    </DialogContent>
  </Dialog>;
}
