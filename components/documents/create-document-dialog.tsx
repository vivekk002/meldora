"use client";

import { useState } from "react";
import { useRouter } from "next/navigation";
import { Button } from "../ui/button";
import { Input } from "../ui/input";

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
  const router = useRouter();

  if (!open) return null;

  const create = async () => {
    if (!title.trim()) return;
    setLoading(true);
    try {
      const res = await fetch("/api/v1/documents", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ title: title.trim(), workspaceId }),
      });
      if (res.ok) {
        const doc = await res.json();
        setOpen(false);
        router.push(`/dashboard/documents/${doc.id}`);
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-background p-6 rounded-lg shadow-lg max-w-md w-full border border-border">
        <h2 className="text-xl font-semibold mb-4 text-primary">
          New Document
        </h2>
        <Input
          value={title}
          onChange={(e) => setTitle(e.target.value)}
          placeholder="Document title"
          autoFocus
          onKeyDown={(e) => {
            if (e.key === "Enter") create();
          }}
        />
        <div className="flex justify-end gap-2 mt-4">
          <Button variant="outline" onClick={() => setOpen(false)}>
            Cancel
          </Button>
          <Button onClick={create} disabled={loading || !title.trim()}>
            {loading ? "Creating..." : "Create"}
          </Button>
        </div>
      </div>
    </div>
  );
}
