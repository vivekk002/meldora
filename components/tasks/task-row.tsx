"use client";

import { BookOpenCheck, Calendar, CircleDot, FileText, GitPullRequest, Rocket } from "lucide-react";
import type { TaskStatus } from "@prisma/client";
import type { TaskItem } from "@/types/types";
import { assignedNames, type AssigneeOption } from "./assignees";
import {
  STATUS_OPTIONS,
  PriorityIcon,
  StatusIcon,
  assigneeInitials,
  formatDueDate,
  priorityMeta,
  statusMeta,
} from "./task-meta";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "../ui/dropdown-menu";

interface TaskRowProps {
  task: TaskItem;
  members: AssigneeOption[];
  active: boolean;
  canWrite: boolean;
  busy?: boolean;
  onOpen: () => void;
  onStatusChange: (status: TaskStatus) => void;
}

export function TaskRow({
  task,
  members,
  active,
  canWrite,
  busy = false,
  onOpen,
  onStatusChange,
}: TaskRowProps) {
  const sMeta = statusMeta(task.status);
  const pMeta = priorityMeta(task.priority);
  const due = formatDueDate(task.dueDate, task.status);
  const people = assigneeInitials(task, members);
  const fullAssignees = assignedNames(task, members);
  const isCompleted = task.status === "COMPLETED";

  return (
    <div
      className={`group flex flex-col gap-2 border-b border-border/80 px-3.5 py-2.5 transition-colors last:border-b-0 md:grid md:grid-cols-[minmax(0,1fr)_6.5rem_9.5rem_6rem_8rem] md:items-center md:gap-3 md:px-4 ${
        active
          ? "bg-accent/55"
          : "bg-card hover:bg-muted/40"
      }`}
    >
      {/* Task title + inline status icon */}
      <div className="flex min-w-0 items-center gap-2.5">
        {canWrite ? (
          <DropdownMenu>
            <DropdownMenuTrigger asChild>
              <button
                type="button"
                disabled={busy}
                aria-label={`Change status for ${task.title} (currently ${sMeta.label})`}
                title={`Status: ${sMeta.label} — click to change`}
                className="grid size-7 shrink-0 place-items-center rounded-md transition-colors hover:bg-muted focus-visible:outline-2 focus-visible:outline-ring disabled:opacity-50"
              >
                <StatusIcon status={task.status} className="size-4" />
              </button>
            </DropdownMenuTrigger>
            <DropdownMenuContent align="start" className="w-40">
              {STATUS_OPTIONS.map((option) => (
                <DropdownMenuItem
                  key={option.value}
                  onSelect={() => {
                    if (option.value !== task.status) onStatusChange(option.value);
                  }}
                  className="gap-2"
                >
                  <StatusIcon status={option.value} className="size-3.5" />
                  <span className={option.value === task.status ? "font-semibold" : ""}>
                    {option.label}
                  </span>
                </DropdownMenuItem>
              ))}
            </DropdownMenuContent>
          </DropdownMenu>
        ) : (
          <span className="grid size-7 shrink-0 place-items-center" title={`Status: ${sMeta.label}`}>
            <StatusIcon status={task.status} className="size-4" />
          </span>
        )}

        <button
          type="button"
          onClick={onOpen}
          className="flex min-w-0 flex-1 flex-col items-start text-left focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-ring"
        >
          <span
            className={`w-full truncate text-sm font-medium transition-colors group-hover:text-primary ${
              isCompleted ? "text-muted-foreground line-through decoration-muted-foreground/50" : "text-foreground"
            }`}
          >
            {task.title}
          </span>
          {(task.description || (task.linkedCounts && (task.linkedCounts.decisions > 0 || task.linkedCounts.documents > 0 || task.linkedCounts.pulls > 0 || task.linkedCounts.issues > 0 || task.linkedCounts.deployments > 0))) && (
            <span className="flex w-full items-center gap-2 text-xs text-muted-foreground">
              {task.description && <span className="min-w-0 flex-1 truncate">{task.description}</span>}
              {task.linkedCounts && (
                <span className="inline-flex shrink-0 items-center gap-2 text-[11px] tabular-nums text-muted-foreground">
                  {task.linkedCounts.decisions > 0 && (
                    <span className="inline-flex items-center gap-0.5" title={`${task.linkedCounts.decisions} linked decision(s)`}>
                      <BookOpenCheck className="size-3 text-copper" aria-hidden="true" />
                      {task.linkedCounts.decisions}
                    </span>
                  )}
                  {task.linkedCounts.documents > 0 && (
                    <span className="inline-flex items-center gap-0.5" title={`${task.linkedCounts.documents} linked document(s)`}>
                      <FileText className="size-3" aria-hidden="true" />
                      {task.linkedCounts.documents}
                    </span>
                  )}
                  {task.linkedCounts.pulls > 0 && (
                    <span className="inline-flex items-center gap-0.5" title={`${task.linkedCounts.pulls} linked PR(s)`}>
                      <GitPullRequest className="size-3 text-primary" aria-hidden="true" />
                      {task.linkedCounts.pulls}
                    </span>
                  )}
                  {task.linkedCounts.issues > 0 && (
                    <span className="inline-flex items-center gap-0.5" title={`${task.linkedCounts.issues} linked issue(s)`}>
                      <CircleDot className="size-3" aria-hidden="true" />
                      {task.linkedCounts.issues}
                    </span>
                  )}
                  {task.linkedCounts.deployments > 0 && (
                    <span className="inline-flex items-center gap-0.5" title={`${task.linkedCounts.deployments} linked deployment(s)`}>
                      <Rocket className="size-3 text-primary" aria-hidden="true" />
                      {task.linkedCounts.deployments}
                    </span>
                  )}
                </span>
              )}
            </span>
          )}
        </button>
      </div>

      {/* Metadata columns (inline compact strip on mobile, aligned grid on desktop) */}
      <div className="flex flex-wrap items-center gap-x-4 gap-y-1.5 pl-9.5 text-xs md:contents md:pl-0">
        {/* Priority */}
        <div className="flex items-center gap-1.5" title={`Priority: ${pMeta.label}`}>
          <PriorityIcon priority={task.priority} className="size-3.5" />
          <span className={pMeta.textClass}>{pMeta.label}</span>
        </div>

        {/* Assignees */}
        <div className="flex min-w-0 items-center gap-1.5" title={fullAssignees}>
          {people.length > 0 ? (
            <>
              <div className="flex -space-x-1.5 shrink-0">
                {people.slice(0, 2).map((person, index) => (
                  <span
                    key={`${person.label}-${index}`}
                    className="grid size-5 place-items-center rounded-full border border-card bg-accent text-[10px] font-semibold text-accent-foreground"
                    aria-hidden="true"
                  >
                    {person.initials}
                  </span>
                ))}
                {people.length > 2 && (
                  <span
                    className="grid size-5 place-items-center rounded-full border border-card bg-muted text-[10px] font-medium text-muted-foreground"
                    aria-hidden="true"
                  >
                    +{people.length - 2}
                  </span>
                )}
              </div>
              <span className="truncate text-muted-foreground">
                {people.length === 1 ? people[0].label : `${people.length} assigned`}
              </span>
            </>
          ) : (
            <span className="text-muted-foreground/70">Unassigned</span>
          )}
        </div>

        {/* Due date */}
        <div
          className={`flex items-center gap-1 tabular-nums ${
            due.overdue
              ? "font-medium text-destructive"
              : due.today
                ? "font-medium text-copper-foreground"
                : "text-muted-foreground"
          }`}
          title={task.dueDate ? `Due ${due.label}${due.overdue ? " (overdue)" : ""}` : "No due date"}
        >
          {task.dueDate && <Calendar className="size-3 shrink-0 md:hidden" aria-hidden="true" />}
          <span>{due.label}</span>
        </div>

        {/* Status pill (hidden label overlap with icon, crisp distinct shape) */}
        <div className="md:flex md:justify-end">
          <span
            className={`inline-flex items-center gap-1.5 rounded-full border px-2 py-0.5 text-xs font-medium whitespace-nowrap ${sMeta.chipClass}`}
          >
            {sMeta.label}
          </span>
        </div>
      </div>
    </div>
  );
}
