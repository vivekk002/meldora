"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import { Label } from "../ui/label";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { DatePicker } from "../ui/date-picker";
import { TaskItem } from "@/types/types";
import { TaskIssues } from "./task-issues";
import { RelatedWork } from "@/components/dashboard/related-work";
import { CopyWorkLink } from "@/components/dashboard/copy-work-link";
import { Assignees, assignedNames, type AssigneeOption } from "./assignees";
import { taskChanges } from "@/lib/task-changes";
import { TASK_DESCRIPTION_MAX_LENGTH, TASK_TITLE_MAX_LENGTH } from "@/lib/task-limits";
import { TaskDocuments } from "@/components/documents/task-documents";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

import { Priority, TaskStatus } from "@prisma/client";

interface TaskDialogueProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  members: AssigneeOption[];
  task: TaskItem;
  onDeleted: () => void;
  onUpdated: (task: TaskItem) => void;
  canWrite: boolean;
}

export default function TaskDialogue({
  open,
  setOpen,
  task, members,
  onDeleted,
  onUpdated,
  canWrite,
}: TaskDialogueProps) {
  const [assigneeIds, setAssignees] = useState(() => task.assignees?.map(a => a.userId) ?? []);
  const [editing, setEditing] = useState(false);
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? "");
  const [priority, setPriority] = useState<Priority>(task.priority);
  const [status, setStatus] = useState<TaskStatus>(task.status);
  const [date, setDate] = useState<Date | undefined>(
    task.dueDate ? new Date(task.dueDate) : undefined,
  );
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);

  const [base, setBase] = useState(task);
  const [latest, setLatest] = useState<TaskItem | null>(null);
  const reassigned = JSON.stringify([...assigneeIds].sort()) !== JSON.stringify((base.assignees?.map(a => a.userId) ?? []).sort());
  const changes = { ...(reassigned && { assigneeIds }), ...taskChanges(base, {
    title: title.trim(), description: description.trim() || null, priority, status,
    dueDate: date?.toISOString() ?? null,
  }) };
  const dirty = editing && Object.keys(changes).length > 0;

  function setFields(value: TaskItem) {
    setAssignees(value.assignees?.map(a => a.userId) ?? []);
    setTitle(value.title);
    setDescription(value.description ?? "");
    setPriority(value.priority);
    setStatus(value.status);
    setDate(value.dueDate ? new Date(value.dueDate) : undefined);
  }

  function reconcile(keepChanges: boolean) {
    if (!latest) return;
    setFields(keepChanges ? { ...latest, ...changes } : latest);
    if (keepChanges && reassigned) setAssignees(assigneeIds);
    setBase(latest);
    onUpdated(latest);
    setLatest(null);
    setError("");
  }

  useEffect(() => {
    if (!dirty) return;
    const guard = (event: Event) => { if (!window.confirm("Your task changes are not saved. Switch anyway?")) event.preventDefault(); };
    window.addEventListener("meldora:before-context-change", guard);
    return () => window.removeEventListener("meldora:before-context-change", guard);
  }, [dirty]);

  if (!open) return null;

  const close = () => {
    if (loading || (dirty && !window.confirm("Discard your unsaved task changes?"))) return;
    setEditing(false);
    setOpen(false);
  };

  const suggestComplete = canWrite && task.status !== "COMPLETED" ? () => {
    setBase(task);
    setFields(task);
    setStatus("COMPLETED");
    setEditing(true);
    setError("");
  } : undefined;

  const handleDelete = async () => {
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/tasks/${task.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setDeleteConfirmOpen(false);
        close();
        onDeleted();
      } else throw new Error((await res.json().catch(() => null))?.error || "Could not delete the task.");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not delete the task.");
      setDeleteConfirmOpen(false);
    } finally {
      setLoading(false);
    }
  };

  const handleSave = async () => {
    if (!title.trim() || !dirty || loading || latest) return;
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/tasks/${task.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...changes, expectedVersion: base.version }),
      });
      if (res.status === 409) {
        const fresh = await fetch(`/api/v1/tasks/${task.id}`, { cache: "no-store" });
        if (!fresh.ok) throw new Error("This task changed. Could not load the current version. Try saving again.");
        setLatest(await fresh.json());
        return;
      }
      if (res.ok) {
        const saved = await res.json();
        setEditing(false);
        onUpdated({ ...task, ...saved });
      } else throw new Error((await res.json().catch(() => null))?.error || "Could not save the task.");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save the task.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(value) => { if (!value) close(); }}>
      <DialogContent className="max-h-[90dvh] overflow-y-auto">
        <DialogTitle className="sr-only">Task details</DialogTitle><DialogDescription className="sr-only">View or edit this task and its related documents.</DialogDescription>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

        {latest && (
          <div role="alert" className="space-y-3 rounded-lg border bg-muted/40 p-3 text-sm">
            <p>Another teammate updated this task. Review their latest version before saving.</p>
            <div className="max-h-32 overflow-auto whitespace-pre-wrap break-words">
              <strong>{latest.title}</strong><p>{assignedNames(latest, members)}</p>
              <p>{latest.description || "No description"}</p>
              <p>{latest.status.replaceAll("_", " ")} · {latest.priority} · {latest.dueDate ? format(new Date(latest.dueDate), "MMM d, yyyy") : "No due date"}</p>
            </div>
            <p>Keeping your edits replaces only the fields you changed. Review the result and save again.</p>
            <div className="flex flex-wrap gap-2">
              <Button size="sm" variant="outline" onClick={() => reconcile(false)}>Use latest</Button>
              <Button size="sm" onClick={() => reconcile(true)}>Keep my edits</Button>
            </div>
          </div>
        )}
        {!editing ? (
          <>
            <h2 className="break-words pr-6 text-xl font-semibold">{task.title}</h2>
            <p className="mt-2 break-words whitespace-pre-wrap text-sm leading-6 text-muted-foreground">
              {task.description ?? "No description"}
            </p>
            <dl className="mt-4 grid grid-cols-1 gap-3 border-t border-border pt-4 text-sm sm:grid-cols-2">
              <div><dt className="text-xs text-muted-foreground">Status</dt><dd className="mt-0.5 capitalize">{task.status.toLowerCase().replace(/_/g, " ")}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Priority</dt><dd className="mt-0.5 capitalize">{task.priority.toLowerCase()}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Due date</dt><dd className="mt-0.5 tabular-nums">{task.dueDate ? format(new Date(task.dueDate), "MMM d, yyyy") : "No due date"}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Assignees</dt><dd className="break-words">{assignedNames(task, members)}</dd></div>
              <div><dt className="text-xs text-muted-foreground">Created by</dt><dd className="mt-0.5 break-words">{task.creator.name ?? "Unknown"} · <span className="tabular-nums text-muted-foreground">{format(new Date(task.createdAt), "MMM d, yyyy")}</span></dd></div>
            </dl>
            <TaskDocuments taskId={task.id} canWrite={canWrite} />
            <RelatedWork kind="task" id={task.id} suggest={suggestComplete} />
            <TaskIssues taskId={task.id} canWrite={canWrite} suggest={suggestComplete} />
            <DialogFooter className="flex-wrap">
              <CopyWorkLink kind="task" id={task.id} />
              <Button variant="ghost" onClick={close}>Close</Button>
              {canWrite && <>
                <Button
                  variant="outline"
                  onClick={() => {
                    setBase(task);
                    setFields(task);
                    setError("");
                    setLatest(null);
                    setEditing(true);
                  }}
                >
                  Edit
                </Button>
                <Button
                  variant="destructive"
                  onClick={() => setDeleteConfirmOpen(true)}
                  disabled={loading}
                >
                  Delete
                </Button>
              </>}
            </DialogFooter>
          </>
        ) : (
          <form onSubmit={(event) => { event.preventDefault(); void handleSave(); }}>
            <DialogHeader>
              <h2 className="pr-6 text-xl font-semibold">Edit Task</h2>
            </DialogHeader>
            <fieldset disabled={loading} className="mt-4 flex min-w-0 flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="edit-task-title">Title</Label>
                <Input
                  id="edit-task-title"
                  maxLength={TASK_TITLE_MAX_LENGTH}
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Task title"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="edit-task-description">Description</Label>
                <textarea
                  id="edit-task-description"
                  maxLength={TASK_DESCRIPTION_MAX_LENGTH}
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Task description"
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="edit-task-due-date">Due Date</Label>
                <DatePicker id="edit-task-due-date" date={date} setDate={setDate} />
              </div>
              <Assignees members={members} ids={assigneeIds} onChange={setAssignees} />
              <div className="grid gap-4 sm:grid-cols-2">
                <div className="flex flex-col gap-2">
                  <Label htmlFor="edit-task-priority">Priority</Label>
                  <Select value={priority} onValueChange={(val) => setPriority(val as Priority)}>
                    <SelectTrigger id="edit-task-priority" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="LOW">Low</SelectItem>
                      <SelectItem value="MEDIUM">Medium</SelectItem>
                      <SelectItem value="HIGH">High</SelectItem>
                      <SelectItem value="URGENT">Urgent</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="flex flex-col gap-2">
                  <Label htmlFor="edit-task-status">Status</Label>
                  <Select value={status} onValueChange={(val) => setStatus(val as TaskStatus)}>
                    <SelectTrigger id="edit-task-status" className="w-full">
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="TODO">Todo</SelectItem>
                      <SelectItem value="IN_PROGRESS">In Progress</SelectItem>
                      <SelectItem value="IN_REVIEW">In Review</SelectItem>
                      <SelectItem value="COMPLETED">Completed</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </fieldset>
            <DialogFooter>
              <Button type="button" variant="outline" disabled={loading} onClick={() => { if (!dirty || window.confirm("Discard your unsaved task changes?")) { setEditing(false); setLatest(null); setError(""); } }}>
                Cancel
              </Button>
              <Button type="submit" disabled={loading || !title.trim() || !dirty || !!latest}>
                {loading ? "Saving..." : "Save"}
              </Button>
            </DialogFooter>
          </form>
        )}
      </DialogContent>
      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title="Delete task?"
        description={`This permanently deletes “${task.title}” and removes its links to documents and decisions.`}
        confirmLabel={loading ? "Deleting..." : "Delete task"}
        busy={loading}
        onConfirm={handleDelete}
      />
    </Dialog>
  );
}
