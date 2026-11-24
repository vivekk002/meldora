"use client";

import { useState } from "react";
import Link from "next/link";
import { format } from "date-fns";
import { Plus, Trash2 } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { Button } from "../ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import CreateDocumentDialog from "./create-document-dialog";

interface DocumentItem {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  author: { name: string | null; image: string | null };
}

interface DocumentsClientProps {
  workspaceId: string;
  initialDocuments: DocumentItem[];
}

export default function DocumentsClient({
  workspaceId,
  initialDocuments,
}: DocumentsClientProps) {
  const [documents, setDocuments] = useState(initialDocuments);
  const [createOpen, setCreateOpen] = useState(false);

  const handleDelete = async (id: string) => {
    const res = await fetch(`/api/v1/documents/${id}`, { method: "DELETE" });
    if (res.ok) {
      setDocuments((prev) => prev.filter((d) => d.id !== id));
    }
  };

  return (
    <div className="flex flex-col gap-6">
      <div className="flex justify-between items-center">
        <h1 className="text-2xl font-bold">Documents</h1>
        <Button onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" /> New Document
        </Button>
      </div>

      {documents.length === 0 ? (
        <p className="text-muted-foreground">
          No documents yet. Create your first document to get started.
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {documents.map((doc) => (
            <Card key={doc.id}>
              <CardHeader>
                <CardTitle>
                  <Link
                    href={`/dashboard/documents/${doc.id}`}
                    className="hover:text-primary transition-colors"
                  >
                    {doc.title}
                  </Link>
                </CardTitle>
              </CardHeader>
              <CardContent>
                <div className="flex items-center gap-2">
                  <Avatar className="h-6 w-6">
                    <AvatarImage src={doc.author.image ?? undefined} />
                    <AvatarFallback className="text-xs">
                      {(doc.author.name ?? "?").charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="text-sm text-muted-foreground">
                    {doc.author.name ?? "Unknown"}
                  </span>
                </div>
                <div className="flex justify-between items-center mt-3">
                  <span className="text-xs text-muted-foreground">
                    {format(new Date(doc.updatedAt), "MMM d, yyyy")}
                  </span>
                  <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => handleDelete(doc.id)}
                    aria-label="Delete document"
                  >
                    <Trash2 className="h-4 w-4 text-destructive" />
                  </Button>
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {createOpen && (
        <CreateDocumentDialog
          workspaceId={workspaceId}
          open={createOpen}
          setOpen={setCreateOpen}
        />
      )}
    </div>
  );
}
