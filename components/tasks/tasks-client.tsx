"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus } from "lucide-react";
import { Button } from "../ui/button";
import type { AssigneeOption } from "./assignees";
import Filters from "./filters";
import TaskCard from "./task-card";
import AddTaskDialogue from "./add-task-dialoge";
import TaskDialogue from "./task-dialogue";
import { TaskItem } from "@/types/types";
import { WorkPage, WorkPageHeader, WorkPagination } from "@/components/dashboard/work-page";

export default function TasksClient({
  context, members, assignee, viewerId,
  initialTasks,
  selectedTaskId,
  canWrite,
  page,
  hasMore,
  initialPriority,
  initialStatus,
  initialCreate = false,
}: {
  context?: string;
  members: AssigneeOption[]; assignee: string; viewerId: string;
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
  const activeTask = selectedTask?.id === taskFromUrl?.id ? selectedTask : taskFromUrl ?? selectedTask;

  useEffect(() => { setTasks(initialTasks); }, [initialTasks]);
  const reload = () => router.refresh();
  const navigate = (nextPage: number, nextPriority = priority, nextStatus = status, nextAssignee = assignee) => router.push(`/dashboard/tasks?${new URLSearchParams({ page: String(nextPage), priority: nextPriority, status: nextStatus, assignee: nextAssignee })}`);

  const filtered = tasks.filter((t) => (priority === "all" || t.priority === priority) && (status === "all" || t.status === status)
    && (assignee === "all" || (assignee === "unassigned" ? !t.assignees?.length : t.assignees?.some(a => a.userId === (assignee === "me" ? viewerId : assignee)))));

  return (
    <WorkPage>
      <WorkPageHeader context={context} title="Tasks" description="Track the work in your project." actions={canWrite && <Button size="sm" className="h-9" onClick={() => setAddOpen(true)}><Plus className="size-4" /> Add Task</Button>} />
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-border bg-card px-3.5 py-2.5">
        <Filters members={members} assignee={assignee} onAssigneeChange={value => navigate(0, priority, status, value)}
          priority={priority}
          status={status}
          onPriorityChange={(value) => navigate(0, value, status)}
          onStatusChange={(value) => navigate(0, priority, value)}
          onClear={() => navigate(0, "all", "all", "all")}
        />
        <span className="text-xs tabular-nums text-muted-foreground">
          {filtered.length} {filtered.length === 1 ? "task" : "tasks"}
        </span>
      </div>

      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card p-6 text-sm text-muted-foreground">
          {priority !== "all" || status !== "all" || assignee !== "all" ? <><p>No tasks match the current filters.</p><Button type="button" variant="link" className="mt-2 h-auto p-0" onClick={() => navigate(0, "all", "all", "all")}>Clear filters</Button></> : page > 0 ? <p>No tasks on this page. Use Previous to go back.</p> : <p>{canWrite ? "No tasks yet. Create your first task to get started." : "No tasks yet. A project member can add tasks."}</p>}
        </div>
      ) : (
        <div className="grid min-w-0 grid-cols-1 gap-3.5 md:grid-cols-2 xl:grid-cols-3">
          {filtered.map((task) => (
            <TaskCard members={members}
              key={task.id}
              task={task}
              onClick={() => setSelectedTask(task)}
            />
          ))}
        </div>
      )}
      {(page > 0 || hasMore) && <WorkPagination previousDisabled={page === 0} nextDisabled={!hasMore} onPrevious={() => navigate(page - 1)} onNext={() => navigate(page + 1)} />}

      <AddTaskDialogue members={members} open={addOpen} setOpen={(open) => { setAddOpen(open); if (!open && initialCreate) router.replace("/dashboard/tasks", { scroll: false }); }} onCreated={reload} />

      {activeTask && (
        <TaskDialogue members={members}
          key={activeTask.id}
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
            setTasks((items) => items.map((item) => item.id === updatedTask.id ? updatedTask : item));
            setSelectedTask(updatedTask);
          }}
        />
      )}
    </WorkPage>
  );
}
