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
import { TaskDocuments } from "@/components/documents/task-documents";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "@/components/ui/dialog";
import { ConfirmDialog } from "@/components/ui/confirm-dialog";

import { Priority, TaskStatus } from "@prisma/client";

interface TaskDialogueProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  task: TaskItem;
  onDeleted: () => void;
  onUpdated: (task: TaskItem) => void;
  canWrite: boolean;
}

export default function TaskDialogue({
  open,
  setOpen,
  task,
  onDeleted,
  onUpdated,
  canWrite,
}: TaskDialogueProps) {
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

  useEffect(() => {
    if (!editing || (title === task.title && description === (task.description ?? "") && priority === task.priority && status === task.status && (date?.toISOString() ?? null) === (task.dueDate ? new Date(task.dueDate).toISOString() : null))) return;
    const guard = (event: Event) => { if (!window.confirm("Your task changes are not saved. Switch anyway?")) event.preventDefault(); };
    window.addEventListener("meldora:before-context-change", guard);
    return () => window.removeEventListener("meldora:before-context-change", guard);
  }, [editing, title, description, priority, status, date, task]);

  if (!open) return null;

  const close = () => {
    setEditing(false);
    setOpen(false);
  };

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
    if (!title.trim()) return;
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/tasks/${task.id}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(),
          description: description.trim() || null,
          priority,
          status,
          dueDate: date ? date.toISOString() : null,
        }),
      });
      if (res.ok) {
        setEditing(false);
        // Return the updated task object
        const updatedTask: TaskItem = {
          id: task.id,
          title: title.trim(),
          description: description.trim() || null,
          priority,
          status,
          dueDate: date ? date.toISOString() : null,
          createdAt: task.createdAt,
          updatedAt: new Date().toISOString(), // This will be updated by server
          creator: task.creator,
        };
        onUpdated(updatedTask);
      } else throw new Error((await res.json().catch(() => null))?.error || "Could not save the task.");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not save the task.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={(value) => { if (!value) close(); }}>
      <DialogContent>
        <DialogTitle className="sr-only">Task details</DialogTitle><DialogDescription className="sr-only">View or edit this task and its related documents.</DialogDescription>
        {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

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
              <div><dt className="text-xs text-muted-foreground">Created by</dt><dd className="mt-0.5 break-words">{task.creator.name ?? "Unknown"} · <span className="tabular-nums text-muted-foreground">{format(new Date(task.createdAt), "MMM d, yyyy")}</span></dd></div>
            </dl>
            <TaskDocuments taskId={task.id} canWrite={canWrite} />
            <DialogFooter className="flex-wrap">
              <Button variant="ghost" onClick={close}>Close</Button>
              {canWrite && <>
                <Button
                  variant="outline"
                  onClick={() => {
                    setTitle(task.title);
                    setDescription(task.description ?? "");
                    setPriority(task.priority);
                    setStatus(task.status);
                    setDate(task.dueDate ? new Date(task.dueDate) : undefined);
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
            <div className="mt-4 flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label htmlFor="edit-task-title">Title</Label>
                <Input
                  id="edit-task-title"
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Task title"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label htmlFor="edit-task-description">Description</Label>
                <textarea
                  id="edit-task-description"
                  rows={3}
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Task description"
                  className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label>Due Date</Label>
                <DatePicker date={date} setDate={setDate} />
              </div>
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
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setEditing(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={loading || !title.trim()}>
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
