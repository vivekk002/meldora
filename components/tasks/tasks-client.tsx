"use client";

import { useEffect, useState } from "react";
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
  page,
  hasMore,
  initialPriority,
  initialStatus,
  initialCreate = false,
}: {
  initialTasks: TaskItem[];
  selectedTaskId?: string;
  canWrite: boolean;
  page: number;
  hasMore: boolean;
  initialPriority: string;
  initialStatus: string;
  initialCreate?: boolean;
}) {
  const router = useRouter();
  const [tasks, setTasks] = useState<TaskItem[]>(initialTasks);
  const priority = initialPriority;
  const status = initialStatus;
  const [addOpen, setAddOpen] = useState(initialCreate);
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);
  const [dismissedTaskId, setDismissedTaskId] = useState<string | null>(null);
  const taskFromUrl =
    selectedTaskId && dismissedTaskId !== selectedTaskId
      ? tasks.find((task) => task.id === selectedTaskId) ?? null
      : null;
  const activeTask = taskFromUrl ?? selectedTask;

  useEffect(() => { setTasks(initialTasks); }, [initialTasks]);
  const reload = () => router.refresh();
  const navigate = (nextPage: number, nextPriority = priority, nextStatus = status) => router.push(`/dashboard/tasks?${new URLSearchParams({ page: String(nextPage), priority: nextPriority, status: nextStatus })}`);

  const filtered = tasks.filter((t) => (priority === "all" || t.priority === priority) && (status === "all" || t.status === status));

  return (
    <div>
      <div className="space-y-4 border-b pb-5">
        <div className="flex flex-wrap items-start justify-between gap-3"><div><h1 className="text-2xl font-semibold">Tasks</h1><p className="mt-1 text-sm text-muted-foreground">Track the work in your project.</p></div>{canWrite && <Button onClick={() => setAddOpen(true)}><Plus className="h-4 w-4" /> Add Task</Button>}</div>
        <Filters
          priority={priority}
          status={status}
          onPriorityChange={(value) => navigate(0, value, status)}
          onStatusChange={(value) => navigate(0, priority, value)}
          onClear={() => navigate(0, "all", "all")}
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
      {(page > 0 || hasMore) && <div className="mt-5 flex gap-2"><Button type="button" variant="outline" disabled={page === 0} onClick={() => navigate(page - 1)}>Previous</Button><Button type="button" variant="outline" disabled={!hasMore} onClick={() => navigate(page + 1)}>Next</Button></div>}

      <AddTaskDialogue open={addOpen} setOpen={(open) => { setAddOpen(open); if (!open && initialCreate) router.replace("/dashboard/tasks", { scroll: false }); }} onCreated={reload} />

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
