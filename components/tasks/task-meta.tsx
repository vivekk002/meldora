import {
  AlertOctagon,
  CheckCircle2,
  Circle,
  CircleDot,
  Clock,
  SignalHigh,
  SignalLow,
  SignalMedium,
} from "lucide-react";
import { format, isPast, isToday } from "date-fns";
import type { Priority, TaskStatus } from "@prisma/client";
import type { TaskItem } from "@/types/types";
import type { AssigneeOption } from "./assignees";

export const STATUS_OPTIONS: {
  value: TaskStatus;
  label: string;
  chipClass: string;
  iconClass: string;
}[] = [
  {
    value: "TODO",
    label: "Todo",
    chipClass: "border-border bg-muted/50 text-muted-foreground",
    iconClass: "text-muted-foreground",
  },
  {
    value: "IN_PROGRESS",
    label: "In progress",
    chipClass: "border-sky-500/30 bg-sky-500/10 text-sky-700 dark:text-sky-300",
    iconClass: "text-sky-600 dark:text-sky-400",
  },
  {
    value: "IN_REVIEW",
    label: "In review",
    chipClass: "border-copper/35 bg-copper-soft text-copper-foreground",
    iconClass: "text-copper",
  },
  {
    value: "COMPLETED",
    label: "Completed",
    chipClass: "border-primary/25 bg-accent text-accent-foreground",
    iconClass: "text-primary",
  },
];

export const PRIORITY_OPTIONS: {
  value: Priority;
  label: string;
  iconClass: string;
  textClass: string;
}[] = [
  {
    value: "URGENT",
    label: "Urgent",
    iconClass: "text-destructive",
    textClass: "text-destructive font-medium",
  },
  {
    value: "HIGH",
    label: "High",
    iconClass: "text-copper",
    textClass: "text-copper-foreground font-medium",
  },
  {
    value: "MEDIUM",
    label: "Medium",
    iconClass: "text-muted-foreground",
    textClass: "text-foreground/80",
  },
  {
    value: "LOW",
    label: "Low",
    iconClass: "text-muted-foreground/70",
    textClass: "text-muted-foreground",
  },
];

export function statusMeta(status: TaskStatus) {
  return STATUS_OPTIONS.find((item) => item.value === status) ?? STATUS_OPTIONS[0];
}

export function priorityMeta(priority: Priority) {
  return PRIORITY_OPTIONS.find((item) => item.value === priority) ?? PRIORITY_OPTIONS[2];
}

export function StatusIcon({ status, className = "size-4" }: { status: TaskStatus; className?: string }) {
  const meta = statusMeta(status);
  const cls = `${className} shrink-0 ${meta.iconClass}`;
  switch (status) {
    case "COMPLETED":
      return <CheckCircle2 className={cls} aria-hidden="true" />;
    case "IN_REVIEW":
      return <Clock className={cls} aria-hidden="true" />;
    case "IN_PROGRESS":
      return <CircleDot className={cls} aria-hidden="true" />;
    default:
      return <Circle className={cls} aria-hidden="true" />;
  }
}

export function PriorityIcon({ priority, className = "size-4" }: { priority: Priority; className?: string }) {
  const meta = priorityMeta(priority);
  const cls = `${className} shrink-0 ${meta.iconClass}`;
  switch (priority) {
    case "URGENT":
      return <AlertOctagon className={cls} aria-hidden="true" />;
    case "HIGH":
      return <SignalHigh className={cls} aria-hidden="true" />;
    case "MEDIUM":
      return <SignalMedium className={cls} aria-hidden="true" />;
    default:
      return <SignalLow className={cls} aria-hidden="true" />;
  }
}

export function formatDueDate(iso: string | null, status: TaskStatus): { label: string; overdue: boolean; today: boolean } {
  if (!iso) return { label: "—", overdue: false, today: false };
  const date = new Date(iso);
  const today = isToday(date);
  const overdue = status !== "COMPLETED" && !today && isPast(date);
  return {
    label: today ? "Today" : format(date, "MMM d"),
    overdue,
    today,
  };
}

export function assigneeInitials(task: TaskItem, members: AssigneeOption[]): { label: string; initials: string }[] {
  return (task.assignees ?? []).map((a) => {
    const label = members.find((m) => m.id === a.userId)?.label || a.user.name || "Former member";
    const parts = label.trim().split(/\s+/);
    const initials = parts.length >= 2 ? `${parts[0][0]}${parts[1][0]}` : label.slice(0, 2);
    return { label, initials: initials.toUpperCase() };
  });
}
