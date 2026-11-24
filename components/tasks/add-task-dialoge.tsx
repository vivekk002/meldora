"use client";

import { useState } from "react";
import { PlusIcon } from "lucide-react";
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

interface AddTaskDialogueProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  onCreated: () => void;
}

export default function AddTaskDialogue({
  open,
  setOpen,
  onCreated,
}: AddTaskDialogueProps) {
  const [title, setTitle] = useState("");
  const [description, setDescription] = useState("");
  const [priority, setPriority] = useState("MEDIUM");
  const [status, setStatus] = useState("TODO");
  const [date, setDate] = useState<Date | undefined>(undefined);
  const [loading, setLoading] = useState(false);

  if (!open) return null;

  const reset = () => {
    setTitle("");
    setDescription("");
    setPriority("MEDIUM");
    setStatus("TODO");
    setDate(undefined);
  };

  const submit = async () => {
    if (!title.trim()) return;
    setLoading(true);
    try {
      const res = await fetch("/api/v1/tasks", {
        method: "POST",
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
        reset();
        setOpen(false);
        onCreated();
      }
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 backdrop-blur-sm">
      <div className="bg-background p-6 rounded-lg shadow-lg max-w-md w-full border border-border relative">
        <PlusIcon
          className="absolute right-4 top-4 cursor-pointer rotate-45 hover:text-red-600 w-6 h-6 transition-colors"
          onClick={() => setOpen(false)}
        />
        <h1 className="text-2xl font-semibold text-center mb-4 text-primary">
          Add a new Task
        </h1>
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
            <Select value={priority} onValueChange={setPriority}>
              <SelectTrigger className="w-full">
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
            <Label>Status</Label>
            <Select value={status} onValueChange={setStatus}>
              <SelectTrigger className="w-full">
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
        <Button
          className="w-full mt-6"
          onClick={submit}
          disabled={loading || !title.trim()}
        >
          {loading ? "Creating..." : "Create Task"}
        </Button>
      </div>
    </div>
  );
}
