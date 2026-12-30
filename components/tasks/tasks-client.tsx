"use client";

import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { Plus, Search, X } from "lucide-react";
import type { TaskStatus } from "@prisma/client";
import { Button } from "../ui/button";
import { Input } from "../ui/input";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "../ui/select";
import type { AssigneeOption } from "./assignees";
import { TaskRow } from "./task-row";
import { STATUS_OPTIONS, StatusIcon } from "./task-meta";
import AddTaskDialogue from "./add-task-dialoge";
import TaskDialogue from "./task-dialogue";
import { TaskItem } from "@/types/types";
import { WorkPage, WorkPageHeader, WorkPagination } from "@/components/dashboard/work-page";

export default function TasksClient({
  context,
  workspaceId,
  members,
  assignee,
  viewerId,
  initialTasks,
  selectedTaskId,
  canWrite,
  canManageDecisions = canWrite,
  canManageDocuments = canWrite,
  page,
  hasMore,
  initialPriority,
  initialStatus,
  initialCreate = false,
}: {
  context?: string;
  workspaceId?: string;
  members: AssigneeOption[];
  assignee: string;
  viewerId: string;
  initialTasks: TaskItem[];
  selectedTaskId?: string;
  canWrite: boolean;
  canManageDecisions?: boolean;
  canManageDocuments?: boolean;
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
  const [search, setSearch] = useState("");
  const [addOpen, setAddOpen] = useState(initialCreate);
  const [selectedTask, setSelectedTask] = useState<TaskItem | null>(null);
  const [dismissedTaskId, setDismissedTaskId] = useState<string | null>(null);
  const [rowError, setRowError] = useState("");
  const [busyIds, setBusyIds] = useState<Record<string, boolean>>({});

  const taskFromUrl =
    selectedTaskId && dismissedTaskId !== selectedTaskId
      ? tasks.find((task) => task.id === selectedTaskId) ?? null
      : null;
  const activeTask = selectedTask?.id === taskFromUrl?.id ? selectedTask : taskFromUrl ?? selectedTask;

  useEffect(() => {
    setTasks(initialTasks);
  }, [initialTasks]);

  const reload = () => router.refresh();
  const navigate = (nextPage: number, nextPriority = priority, nextStatus = status, nextAssignee = assignee) =>
    router.push(
      `/dashboard/tasks?${new URLSearchParams({
        page: String(nextPage),
        priority: nextPriority,
        status: nextStatus,
        assignee: nextAssignee,
      })}`,
    );

  const query = search.trim().toLowerCase();
  const filtered = tasks.filter((t) => {
    if (priority !== "all" && t.priority !== priority) return false;
    if (status !== "all" && t.status !== status) return false;
    if (
      assignee !== "all" &&
      (assignee === "unassigned"
        ? Boolean(t.assignees?.length)
        : !t.assignees?.some((a) => a.userId === (assignee === "me" ? viewerId : assignee)))
    ) {
      return false;
    }
    if (query) {
      const haystack = `${t.title} ${t.description ?? ""}`.toLowerCase();
      if (!haystack.includes(query)) return false;
    }
    return true;
  });

  // Only display exact counts when the full unfiltered status set is loaded on page 0.
  const canShowExactCounts = page === 0 && !hasMore && status === "all";
  const countByStatus = (target: TaskStatus | "all") => {
    if (!canShowExactCounts) return null;
    if (target === "all") return tasks.length;
    return tasks.filter((item) => item.status === target).length;
  };

  const hasFilters = assignee !== "all" || priority !== "all" || status !== "all" || Boolean(query);

  const handleQuickStatusChange = async (task: TaskItem, nextStatus: TaskStatus) => {
    if (!canWrite || busyIds[task.id]) return;
    setRowError("");
    const snapshot = task;
    setBusyIds((current) => ({ ...current, [task.id]: true }));
    setTasks((items) => items.map((item) => (item.id === task.id ? { ...item, status: nextStatus } : item)));
    if (selectedTask?.id === task.id) {
      setSelectedTask((current) => (current ? { ...current, status: nextStatus } : current));
    }

    try {
      const res = await fetch(`/api/v1/tasks/${encodeURIComponent(task.id)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ status: nextStatus, expectedVersion: task.version }),
      });
      if (!res.ok) {
        const body = await res.json().catch(() => null);
        throw new Error(
          res.status === 409
            ? "This task changed elsewhere. Open it to review the latest version."
            : body?.error || "Could not update task status.",
        );
      }
      const saved = (await res.json()) as TaskItem;
      const merged = { ...snapshot, ...saved };
      setTasks((items) => items.map((item) => (item.id === task.id ? merged : item)));
      if (selectedTask?.id === task.id) setSelectedTask(merged);
      reload();
    } catch (err) {
      setTasks((items) => items.map((item) => (item.id === task.id ? snapshot : item)));
      if (selectedTask?.id === task.id) setSelectedTask(snapshot);
      setRowError(err instanceof Error ? err.message : "Could not update task status.");
    } finally {
      setBusyIds((current) => {
        const next = { ...current };
        delete next[task.id];
        return next;
      });
    }
  };

  return (
    <WorkPage className="gap-4">
      <WorkPageHeader
        context={context}
        title="Tasks"
        description="Track, prioritize, and update the work in your project."
        actions={
          canWrite && (
            <Button size="sm" className="h-9 gap-1.5" onClick={() => setAddOpen(true)}>
              <Plus className="size-4" />
              Add task
            </Button>
          )
        }
      />

      {/* Quick status tabs */}
      <div
        role="tablist"
        aria-label="Filter tasks by status"
        className="flex items-center gap-1.5 overflow-x-auto pb-0.5"
      >
        <button
          type="button"
          role="tab"
          aria-selected={status === "all"}
          onClick={() => navigate(0, priority, "all")}
          className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
            status === "all"
              ? "border-primary bg-primary text-primary-foreground"
              : "border-border bg-card text-muted-foreground hover:bg-muted/70 hover:text-foreground"
          }`}
        >
          <span>All</span>
          {countByStatus("all") !== null && (
            <span className={`tabular-nums ${status === "all" ? "text-primary-foreground/80" : "text-muted-foreground/80"}`}>
              {countByStatus("all")}
            </span>
          )}
        </button>

        {STATUS_OPTIONS.map((option) => {
          const activeTab = status === option.value;
          const count = countByStatus(option.value);
          return (
            <button
              key={option.value}
              type="button"
              role="tab"
              aria-selected={activeTab}
              onClick={() => navigate(0, priority, option.value)}
              className={`inline-flex h-8 shrink-0 items-center gap-1.5 rounded-full border px-3 text-xs font-medium transition-colors focus-visible:outline-2 focus-visible:outline-ring ${
                activeTab
                  ? "border-primary bg-primary text-primary-foreground"
                  : "border-border bg-card text-muted-foreground hover:bg-muted/70 hover:text-foreground"
              }`}
            >
              <StatusIcon
                status={option.value}
                className={`size-3.5 ${activeTab ? "!text-primary-foreground" : ""}`}
              />
              <span>{option.label}</span>
              {count !== null && (
                <span className={`tabular-nums ${activeTab ? "text-primary-foreground/80" : "text-muted-foreground/80"}`}>
                  {count}
                </span>
              )}
            </button>
          );
        })}
      </div>

      {/* Compact search + priority/assignee filters */}
      <div className="flex flex-wrap items-center justify-between gap-2.5 rounded-xl border border-border bg-card px-3 py-2">
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-2">
          <div className="relative min-w-44 flex-1 sm:max-w-xs">
            <Search className="pointer-events-none absolute top-1/2 left-2.5 size-3.5 -translate-y-1/2 text-muted-foreground" aria-hidden="true" />
            <Input
              value={search}
              onChange={(event) => setSearch(event.target.value)}
              placeholder="Search tasks…"
              aria-label="Search loaded tasks"
              className="h-8 pl-8 pr-7 text-xs"
            />
            {search && (
              <button
                type="button"
                aria-label="Clear search"
                onClick={() => setSearch("")}
                className="absolute top-1/2 right-2 -translate-y-1/2 rounded p-0.5 text-muted-foreground hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
              >
                <X className="size-3" />
              </button>
            )}
          </div>

          <Select value={priority} onValueChange={(value) => navigate(0, value, status)}>
            <SelectTrigger className="h-8 w-36 text-xs" aria-label="Filter by priority">
              <SelectValue placeholder="Priority" />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All priorities</SelectItem>
              <SelectItem value="URGENT">Urgent</SelectItem>
              <SelectItem value="HIGH">High</SelectItem>
              <SelectItem value="MEDIUM">Medium</SelectItem>
              <SelectItem value="LOW">Low</SelectItem>
            </SelectContent>
          </Select>

          <Select value={assignee} onValueChange={(value) => navigate(0, priority, status, value)}>
            <SelectTrigger className="h-8 w-40 text-xs" aria-label="Filter by assignee">
              <SelectValue />
            </SelectTrigger>
            <SelectContent>
              <SelectItem value="all">All assignees</SelectItem>
              <SelectItem value="me">Assigned to me</SelectItem>
              <SelectItem value="unassigned">Unassigned</SelectItem>
              {members.map((m) => (
                <SelectItem key={m.id} value={m.id}>
                  {m.label}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>

          {hasFilters && (
            <Button
              variant="ghost"
              size="sm"
              className="h-8 gap-1 px-2 text-xs"
              onClick={() => {
                setSearch("");
                navigate(0, "all", "all", "all");
              }}
            >
              <X className="size-3.5" />
              Clear
            </Button>
          )}
        </div>

        <span className="px-1 text-xs tabular-nums text-muted-foreground">
          {filtered.length} {filtered.length === 1 ? "task" : "tasks"}
        </span>
      </div>

      {rowError && (
        <div role="alert" className="flex items-center justify-between gap-2 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2 text-xs text-destructive">
          <span>{rowError}</span>
          <button
            type="button"
            aria-label="Dismiss error"
            onClick={() => setRowError("")}
            className="rounded p-0.5 hover:bg-destructive/10"
          >
            <X className="size-3.5" />
          </button>
        </div>
      )}

      {/* High-density task list */}
      {filtered.length === 0 ? (
        <div className="rounded-xl border border-dashed border-border bg-card px-6 py-12 text-center text-sm text-muted-foreground">
          {hasFilters ? (
            <>
              <p className="font-medium text-foreground">No tasks match your filters</p>
              <p className="mt-1 text-xs text-muted-foreground">Try adjusting your search or clearing the active filters.</p>
              <Button
                type="button"
                variant="outline"
                size="sm"
                className="mt-4"
                onClick={() => {
                  setSearch("");
                  navigate(0, "all", "all", "all");
                }}
              >
                Clear filters
              </Button>
            </>
          ) : page > 0 ? (
            <p>No tasks on this page. Use Previous to go back.</p>
          ) : (
            <>
              <p className="font-medium text-foreground">No tasks yet</p>
              <p className="mt-1 text-xs text-muted-foreground">
                {canWrite ? "Create your first task to start tracking work in this project." : "A project member can add tasks here."}
              </p>
              {canWrite && (
                <Button size="sm" className="mt-4 gap-1.5" onClick={() => setAddOpen(true)}>
                  <Plus className="size-4" />
                  Add task
                </Button>
              )}
            </>
          )}
        </div>
      ) : (
        <div className="overflow-hidden rounded-xl border border-border bg-card shadow-xs">
          {/* Desktop column header */}
          <div className="hidden grid-cols-[minmax(0,1fr)_6.5rem_9.5rem_6rem_8rem] items-center gap-3 border-b border-border bg-muted/35 px-4 py-2 text-xs font-medium text-muted-foreground md:grid">
            <span>Task</span>
            <span>Priority</span>
            <span>Assignees</span>
            <span>Due</span>
            <span className="text-right">Status</span>
          </div>

          <div role="list" aria-label="Tasks">
            {filtered.map((task) => (
              <div key={task.id} role="listitem">
                <TaskRow
                  task={task}
                  members={members}
                  active={activeTask?.id === task.id}
                  canWrite={canWrite}
                  busy={Boolean(busyIds[task.id])}
                  onOpen={() => setSelectedTask(task)}
                  onStatusChange={(nextStatus) => void handleQuickStatusChange(task, nextStatus)}
                />
              </div>
            ))}
          </div>
        </div>
      )}

      {(page > 0 || hasMore) && (
        <WorkPagination
          previousDisabled={page === 0}
          nextDisabled={!hasMore}
          onPrevious={() => navigate(page - 1)}
          onNext={() => navigate(page + 1)}
        />
      )}

      <AddTaskDialogue
        members={members}
        open={addOpen}
        setOpen={(open) => {
          setAddOpen(open);
          if (!open && initialCreate) router.replace("/dashboard/tasks", { scroll: false });
        }}
        onCreated={reload}
      />

      {activeTask && (
        <TaskDialogue
          members={members}
          key={activeTask.id}
          open={Boolean(activeTask)}
          workspaceId={workspaceId}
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
          canManageDecisions={canManageDecisions}
          canManageDocuments={canManageDocuments}
          onDeleted={reload}
          onUpdated={(updatedTask) => {
            reload();
            setTasks((items) => items.map((item) => (item.id === updatedTask.id ? updatedTask : item)));
            setSelectedTask(updatedTask);
          }}
        />
      )}
    </WorkPage>
  );
}
