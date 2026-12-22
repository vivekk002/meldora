"use client";

import { trackFunnelEvent } from "@/lib/analytics";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogFooter } from "../ui/dialog";

interface CreateDocumentDialogProps {
  workspaceId: string;
  open: boolean;
  setOpen: (open: boolean) => void;
}

export default function CreateDocumentDialog({
  workspaceId,
  open,
  setOpen,
}: CreateDocumentDialogProps) {
  const [title, setTitle] = useState("");
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const router = useRouter();
  useEffect(() => {
    if (!open || !title.trim()) return;
    const guard = (event: Event) => { if (!window.confirm("Your new document has not been created. Switch anyway?")) event.preventDefault(); };
    window.addEventListener("meldora:before-context-change", guard);
    return () => window.removeEventListener("meldora:before-context-change", guard);
  }, [open, title]);

  if (!open) return null;

  const create = async () => {
    if (!title.trim() || loading) return;
    setLoading(true);
    setError("");
    try {
      const res = await fetch("/api/v1/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim(), workspaceId }),
      });
      if (res.ok) {
        trackFunnelEvent("activation_milestone", { kind: "document" });
        const doc = await res.json();
        router.push(`/dashboard/documents/${doc.id}`);
      } else setError("Could not create the document. Please try again.");
    } catch {
      setError("Could not create the document. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogTitle className="text-xl font-semibold">
          New Document
        </DialogTitle>
        <DialogDescription className="mt-1 text-sm text-muted-foreground">Give your document a title to get started.</DialogDescription>
        <form onSubmit={(event) => { event.preventDefault(); void create(); }}>
        <label htmlFor="new-document-title" className="mt-4 block text-sm font-medium">Title</label>
        <Input
          id="new-document-title"
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Document title"
          className="mt-1"
        />
        {error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}
        <DialogFooter>
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button type="submit" disabled={loading || !title.trim()}>
            {loading ? "Creating..." : "Create"}
          </Button>
        </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
