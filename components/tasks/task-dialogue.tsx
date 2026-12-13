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
import { Dialog, DialogContent, DialogDescription, DialogTitle } from "@/components/ui/dialog";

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
    if (!window.confirm(`Delete “${task.title}”? This permanently deletes the task and its links.`)) return;
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/tasks/${task.id}`, {
        method: "DELETE",
      });
      if (res.ok) {
        close();
        onDeleted();
      } else throw new Error((await res.json().catch(() => null))?.error || "Could not delete the task.");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not delete the task.");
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
            <h2 className="text-xl font-bold mb-4 pr-6">{task.title}</h2>
            <p className="text-muted-foreground mb-4">
              {task.description ?? "No description"}
            </p>
            <div className="flex justify-between mt-4 border-t pt-4">
              <div className="flex flex-col gap-2 text-sm text-muted-foreground border-r pr-4">
                <p>Status: {task.status.toLowerCase().replace(/_/g, " ")}</p>
                <p>Priority: {task.priority.toLowerCase()}</p>
                <p>
                  Due Date:{" "}
                  {task.dueDate
                    ? format(new Date(task.dueDate), "MMM d, yyyy")
                    : "No due date"}
                </p>
              </div>
              <div className="flex flex-col gap-2 text-sm text-muted-foreground">
                <p>Created By: {task.creator.name ?? "Unknown"}</p>
                <p>
                  Created On:{" "}
                  {format(new Date(task.createdAt), "MMM d, yyyy")}
                </p>
              </div>
            </div>
            <TaskDocuments taskId={task.id} canWrite={canWrite} />
            {canWrite && <div className="flex justify-end gap-2 mt-4">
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
                onClick={handleDelete}
                disabled={loading}
              >
                Delete
              </Button>
            </div>}
            <Button variant="ghost" className="mt-3 w-full" onClick={close}>Close</Button>
          </>
        ) : (
          <>
            <h2 className="text-xl font-bold mb-4 pr-6">Edit Task</h2>
            <div className="flex flex-col gap-4">
              <div className="flex flex-col gap-2">
                <Label>Title</Label>
                <Input
                  value={title}
                  onChange={(e) => setTitle(e.target.value)}
                  placeholder="Task title"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label>Description</Label>
                <Input
                  value={description}
                  onChange={(e) => setDescription(e.target.value)}
                  placeholder="Task description"
                />
              </div>
              <div className="flex flex-col gap-2">
                <Label>Due Date</Label>
                <DatePicker date={date} setDate={setDate} />
              </div>
              <div className="flex flex-col gap-2">
                <Label>Priority</Label>
                <Select value={priority} onValueChange={(val) => setPriority(val as Priority)}>
                  <SelectTrigger className="w-full">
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
                <Label>Status</Label>
                <Select value={status} onValueChange={(val) => setStatus(val as TaskStatus)}>
                  <SelectTrigger className="w-full">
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
            <div className="flex justify-end gap-2 mt-4">
              <Button variant="outline" onClick={() => setEditing(false)}>
                Cancel
              </Button>
              <Button onClick={handleSave} disabled={loading || !title.trim()}>
                {loading ? "Saving..." : "Save"}
              </Button>
            </div>
          </>
        )}
      </DialogContent>
    </Dialog>
  );
}
