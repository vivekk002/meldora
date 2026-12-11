"use client";

import { useMemo, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "../ui/button";
import Filters from "./filters";
import TaskCard from "./task-card";
import AddTaskDialogue from "./add-task-dialoge";
import TaskDialogue from "./task-dialogue";
import { TaskItem } from "@/types/types";

export default function TasksClient({
  initialTasks,
  selectedTaskId,
  canWrite,
}: {
  initialTasks: TaskItem[];
  selectedTaskId?: string;
  canWrite: boolean;
}) {
  const router = useRouter();
  const [tasks, setTasks] = useState<TaskItem[]>(initialTasks);
  const [priority, setPriority] = useState("all");
  const [status, setStatus] = useState("all");
  const [addOpen, setAddOpen] = useState(false);
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);
  const [dismissedTaskId, setDismissedTaskId] = useState<string | null>(null);
  const taskFromUrl =
    selectedTaskId && dismissedTaskId !== selectedTaskId
      ? tasks.find((task) => task.id === selectedTaskId) ?? null
      : null;
  const activeTask = taskFromUrl ?? selectedTask;

  const reload = async () => {
    const res = await fetch("/api/v1/tasks");
    if (res.ok) {
      const data: TaskItem[] = await res.json();
      setTasks(data);
      setSelectedTask((prev) => {
        if (!prev) return prev;
        return data.find((t) => t.id === prev.id) ?? prev;
      });
    }
  };

  const filtered = useMemo(() => {
    return tasks.filter((t) => {
      if (priority !== "all" && t.priority !== priority) return false;
      if (status !== "all" && t.status !== status) return false;
      return true;
    });
  }, [tasks, priority, status]);

  return (
    <div>
      <div className="space-y-4 border-b pb-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-semibold">Tasks</h1><p className="mt-1 text-sm text-muted-foreground">Track the work in your workspace.</p></div>{canWrite && <Button onClick={() => setAddOpen(true)}><Plus className="h-4 w-4" /> Add Task</Button>}</div>
        <Filters
          priority={priority}
          status={status}
          onPriorityChange={setPriority}
          onStatusChange={setStatus}
          onClear={() => {
            setPriority("all");
            setStatus("all");
          }}
        />
      </div>

      {filtered.length === 0 ? (
        <p className="text-muted-foreground mt-6">
          {tasks.length === 0
            ? "No tasks yet. Create your first task."
            : "No tasks match the current filters."}
        </p>
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 mt-4">
          {filtered.map((task) => (
            <TaskCard
              key={task.id}
              task={task}
              onClick={() => setSelectedTask(task)}
            />
          ))}
        </div>
      )}

      <AddTaskDialogue open={addOpen} setOpen={setAddOpen} onCreated={reload} />

      {activeTask && (
        <TaskDialogue
          open={!!activeTask}
          setOpen={(open) => {
            if (!open) {
              setSelectedTask(null);
              if (selectedTaskId) {
                setDismissedTaskId(selectedTaskId);
                router.replace("/dashboard/tasks", { scroll: false });
              }
            }
          }}
          task={activeTask}
          canWrite={canWrite}
          onDeleted={reload}
          onUpdated={(updatedTask) => {
            reload();
            // Update selected task with the latest data
            setSelectedTask(updatedTask);
          }}
        />
      )}
    </div>
  );
}
