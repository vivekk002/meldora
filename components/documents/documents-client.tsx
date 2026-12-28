"use client";

import { trackFunnelEvent } from "@/lib/analytics";

import { useEffect, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { format } from "date-fns";
import { ArrowUpRight, FileText, Plus, Trash2, Upload } from "lucide-react";
import { Card, CardContent, CardHeader, CardTitle } from "../ui/card";
import { Button } from "../ui/button";
import { Avatar, AvatarFallback, AvatarImage } from "../ui/avatar";
import CreateDocumentDialog from "./create-document-dialog";
import { Input } from "../ui/input";
import { NativeSelect } from "../ui/native-select";
import { Dialog, DialogContent, DialogTitle, DialogDescription, DialogFooter } from "../ui/dialog";
import { WorkPage, WorkPageHeader, WorkPagination } from "@/components/dashboard/work-page";

interface DocumentItem {
  id: string;
  title: string;
  createdAt: string;
  updatedAt: string;
  author: { name: string | null; image: string | null };
  canDelete: boolean;
}

interface DocumentsClientProps {
  workspaceId: string;
  initialDocuments: DocumentItem[];
  canWrite: boolean;
  initialQuery: string;
  initialSort: string;
  page: number;
  hasMore: boolean;
  initialCreate?: boolean;
}

export default function DocumentsClient({
  workspaceId,
  initialDocuments,
  canWrite,
  initialQuery,
  initialSort,
  page,
  hasMore,
  initialCreate = false,
}: DocumentsClientProps) {
  const [documents, setDocuments] = useState(initialDocuments);
  const [createOpen, setCreateOpen] = useState(initialCreate);
  const [query, setQuery] = useState(initialQuery);
  const [sort, setSort] = useState(initialSort);
  const [deleteTarget, setDeleteTarget] = useState<DocumentItem | null>(null);
  const [deleting, setDeleting] = useState(false);
  const [error, setError] = useState("");
  const [uploadError, setUploadError] = useState("");
  const [uploading, setUploading] = useState(false);
  const fileInput = useRef<HTMLInputElement>(null);
  const router = useRouter();
  useEffect(() => { setDocuments(initialDocuments); }, [initialDocuments]);
  useEffect(() => { setQuery(initialQuery); setSort(initialSort); }, [initialQuery, initialSort]);

  async function upload(file: File) {
    setUploadError("");
    if (!file.size || file.size > 10 * 1024 * 1024) { setUploadError("Choose a non-empty file of 10 MB or less."); return; }
    setUploading(true);
    try {
      const form = new FormData(); form.append("file", file);
      const response = await fetch("/api/v1/documents/upload", { method: "POST", body: form });
      const body = await response.json();
      if (!response.ok) throw new Error(body.error || "Unable to upload the file.");
      trackFunnelEvent("activation_milestone", { kind: "document" });
      router.push(`/dashboard/documents/${encodeURIComponent(body.id)}`);
    } catch (err) { setUploadError(err instanceof Error ? err.message : "Unable to upload the file."); }
    finally { setUploading(false); if (fileInput.current) fileInput.current.value = ""; }
  }

  const handleDelete = async (id: string) => {
    setDeleting(true); setError("");
    try {
      const res = await fetch(`/api/v1/documents/${id}`, { method: "DELETE" });
      if (!res.ok) throw new Error("Could not delete this document. Please try again.");
      setDocuments((prev) => prev.filter((d) => d.id !== id));
      setDeleteTarget(null);
    } catch (err) { setError(err instanceof Error ? err.message : "Could not delete this document."); }
    finally { setDeleting(false); }
  };
  const pageUrl = (nextPage: number) => `/dashboard/documents?${new URLSearchParams({ q: initialQuery, sort: initialSort, page: String(nextPage) })}`;

  return (
    <WorkPage>
      <WorkPageHeader title="Documents" description="Keep project documents and supporting files together." actions={canWrite && <><input ref={fileInput} type="file" className="sr-only" tabIndex={-1} aria-label="Choose a file to upload" onChange={(event) => { const file = event.target.files?.[0]; if (file) void upload(file); }} /><Button size="sm" variant="outline" className="h-9" disabled={uploading} onClick={() => fileInput.current?.click()}><Upload className="size-4" /> {uploading ? "Uploading..." : "Upload file"}</Button><Button size="sm" className="h-9" onClick={() => setCreateOpen(true)}>
          <Plus className="h-4 w-4" /> New Document
        </Button></>} />
      {uploadError && <p role="alert" className="text-sm text-destructive">{uploadError}</p>}

      <div className="flex flex-col gap-3 rounded-xl border border-border bg-card p-3.5 sm:flex-row sm:items-end sm:justify-between">
        <form action="/dashboard/documents" className="flex flex-1 flex-wrap items-end gap-3">
          <div className="min-w-0 flex-1 sm:max-w-xs">
            <label htmlFor="document-search" className="text-xs font-medium text-muted-foreground">Search documents</label>
            <Input id="document-search" name="q" type="search" className="mt-1 h-9" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Search by title" />
          </div>
          <div>
            <label htmlFor="document-sort" className="text-xs font-medium text-muted-foreground">Sort by</label>
            <NativeSelect id="document-sort" name="sort" value={sort} onChange={(event) => setSort(event.target.value)} wrapperClassName="mt-1" className="h-9">
              <option value="recent">Recently updated</option>
              <option value="name">Name</option>
            </NativeSelect>
          </div>
          <Button type="submit" size="sm" variant="outline" className="h-9">Apply</Button>
        </form>
        {canWrite && <p className="text-xs text-muted-foreground sm:pb-1.5">Uploads up to 10 MB are visible to project members.</p>}
      </div>
      {documents.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">
          {initialQuery ? <><p>No documents match your search.</p><Link href="/dashboard/documents" className="mt-2 inline-block text-sm text-primary underline underline-offset-4">Clear search</Link></> : page > 0 ? <p>No documents on this page. Use Previous to go back.</p> : <p>{canWrite ? "No documents yet. Create a document or upload a file to get started." : "No documents yet. A project member can add documents."}</p>}
        </div>
      ) : (
        <div className="grid grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {documents.map((doc) => (
            <Card key={doc.id} className="gap-0 transition-colors hover:border-primary/40">
              <CardHeader className="min-w-0 gap-4">
                <div className="flex items-center justify-between gap-3"><span className="grid size-9 place-items-center rounded-lg bg-accent text-primary"><FileText className="size-4" aria-hidden="true" /></span><ArrowUpRight className="size-4 text-muted-foreground" aria-hidden="true" /></div>
                <CardTitle className="min-w-0 break-words leading-snug">
                  <Link
                    href={`/dashboard/documents/${doc.id}`}
                    className="hover:text-primary transition-colors"
                  >
                    {doc.title}
                  </Link>
                </CardTitle>
              </CardHeader>
              <CardContent className="mt-auto pt-5">
                <div className="flex items-center gap-2">
                  <Avatar className="size-6">
                    <AvatarImage src={doc.author.image ?? undefined} alt="" />
                    <AvatarFallback className="text-xs">
                      {(doc.author.name ?? "?").charAt(0).toUpperCase()}
                    </AvatarFallback>
                  </Avatar>
                  <span className="truncate text-sm text-muted-foreground">
                    {doc.author.name ?? "Unknown"}
                  </span>
                </div>
                <div className="mt-4 flex items-center justify-between border-t border-border pt-3">
                  <span className="text-xs tabular-nums text-muted-foreground">
                    {format(new Date(doc.updatedAt), "MMM d, yyyy")}
                  </span>
                  {doc.canDelete && <Button
                    variant="ghost"
                    size="icon"
                    onClick={() => { setError(""); setDeleteTarget(doc); }}
                    aria-label="Delete document"
                  >
                    <Trash2 className="size-4 text-destructive" />
                  </Button>}
                </div>
              </CardContent>
            </Card>
          ))}
        </div>
      )}
      {(page > 0 || hasMore) && <WorkPagination previousDisabled={page === 0} nextDisabled={!hasMore} onPrevious={() => router.push(pageUrl(page - 1))} onNext={() => router.push(pageUrl(page + 1))} />}

      <Dialog open={Boolean(deleteTarget)} onOpenChange={(open) => { if (!open && !deleting) { setDeleteTarget(null); setError(""); } }}>
        <DialogContent><DialogTitle>Delete document?</DialogTitle><DialogDescription className="mt-2 text-sm text-muted-foreground">“{deleteTarget?.title}” and its links will be permanently deleted.</DialogDescription>{error && <p role="alert" className="mt-3 text-sm text-destructive">{error}</p>}<DialogFooter><Button variant="outline" disabled={deleting} onClick={() => setDeleteTarget(null)}>Cancel</Button><Button variant="destructive" disabled={deleting} onClick={() => { if (deleteTarget) void handleDelete(deleteTarget.id); }}>{deleting ? "Deleting..." : "Delete document"}</Button></DialogFooter></DialogContent>
      </Dialog>

      {createOpen && (
        <CreateDocumentDialog
          workspaceId={workspaceId}
          open={createOpen}
          setOpen={(open) => { setCreateOpen(open); if (!open && initialCreate) router.replace("/dashboard/documents", { scroll: false }); }}
        />
      )}
    </WorkPage>
  );
}
