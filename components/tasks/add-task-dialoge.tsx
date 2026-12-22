"use client";

import { Assignees, type AssigneeOption } from "./assignees";
import { trackFunnelEvent } from "@/lib/analytics";
import { TASK_DESCRIPTION_MAX_LENGTH, TASK_TITLE_MAX_LENGTH } from "@/lib/task-limits";

import { useEffect, useState } from "react";
import { Label } from "../ui/label";
import { Input } from "../ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import { DatePicker } from "../ui/date-picker";
import { Button } from "../ui/button";
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle } from "../ui/dialog";

interface AddTaskDialogueProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  members: AssigneeOption[];
  onCreated: () => void;
}

export default function AddTaskDialogue({
  open,
  setOpen,
  onCreated, members,
}: AddTaskDialogueProps) {
  const [assigneeIds, setAssignees] = useState<string[]>([]);
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [status, setStatus] = useState("TODO");
  const [date, setDate] = useState<Date | undefined>(undefined);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => {
    if (!open || !(assigneeIds.length || title.trim() || description.trim() || date || priority !== "MEDIUM" || status !== "TODO")) return;
    const guard = (event: Event) => { if (!window.confirm("Your new task is not saved. Switch anyway?")) event.preventDefault(); };
    window.addEventListener("meldora:before-context-change", guard);
    return () => window.removeEventListener("meldora:before-context-change", guard);
  }, [open, title, description, date, priority, status, assigneeIds]);

  if (!open) return null;

  const reset = () => {
    setAssignees([]);
    setTitle("");
    setDescription("");
    setPriority("MEDIUM");
    setStatus("TODO");
    setDate(undefined);
  };

  const submit = async () => {
    if (!title.trim() || loading) return;
    setError("");
    setLoading(true);
    try {
      const res = await fetch("/api/v1/tasks", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          title: title.trim(), assigneeIds,
          description: description.trim() || null,
          priority,
          status,
          dueDate: date ? date.toISOString() : null,
        }),
      });
      if (res.ok) {
        trackFunnelEvent("activation_milestone", { kind: "task" });
        reset();
        setOpen(false);
        onCreated();
      } else throw new Error((await res.json().catch(() => null))?.error || "Could not create the task.");
    } catch (error) {
      setError(error instanceof Error ? error.message : "Could not create the task.");
    } finally {
      setLoading(false);
    }
  };

  return (
    <Dialog open={open} onOpenChange={setOpen}>
      <DialogContent>
        <DialogHeader>
          <DialogTitle className="text-xl font-semibold">
            Add a new Task
          </DialogTitle>
          <DialogDescription className="text-sm text-muted-foreground">Add the details your team needs to get started.</DialogDescription>
        </DialogHeader>
        <form className="mt-4" onSubmit={(event) => { event.preventDefault(); void submit(); }}>
        {error && <p role="alert" className="mb-3 text-sm text-destructive">{error}</p>}
        <div className="flex flex-col gap-4">
          <div className="flex flex-col gap-2">
            <Label htmlFor="new-task-title">Title</Label>
            <Input
              id="new-task-title"
              maxLength={TASK_TITLE_MAX_LENGTH}
              value={title}
              onChange={(e) => setTitle(e.target.value)}
              placeholder="Task title"
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="new-task-description">Description</Label>
            <textarea
              id="new-task-description"
              maxLength={TASK_DESCRIPTION_MAX_LENGTH}
              rows={3}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Task description"
              className="w-full rounded-md border border-input bg-background px-3 py-2 text-sm placeholder:text-muted-foreground focus-visible:outline-2 focus-visible:outline-ring"
            />
          </div>
          <div className="flex flex-col gap-2">
            <Label htmlFor="new-task-due-date">Due Date</Label>
            <DatePicker id="new-task-due-date" date={date} setDate={setDate} />
          </div>
          <Assignees members={members} ids={assigneeIds} onChange={setAssignees} />
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="flex flex-col gap-2">
              <Label htmlFor="new-task-priority">Priority</Label>
              <Select value={priority} onValueChange={setPriority}>
                <SelectTrigger id="new-task-priority" className="w-full">
                  <SelectValue placeholder="Select a priority" />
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
              <Label htmlFor="new-task-status">Status</Label>
              <Select value={status} onValueChange={setStatus}>
                <SelectTrigger id="new-task-status" className="w-full">
                  <SelectValue placeholder="Select a status" />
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
          <Button type="button" variant="outline" onClick={() => setOpen(false)}>Cancel</Button>
          <Button
            type="submit"
            disabled={loading || !title.trim()}
          >
            {loading ? "Creating..." : "Create Task"}
          </Button>
        </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
