"use client";

import type { MouseEvent, ReactNode } from "react";
import Link from "next/link";
import { ArrowUpRight, BookOpenCheck, CheckSquare, FileText } from "lucide-react";
import { Badge } from "@/components/ui/badge";
import { cn } from "@/lib/utils";

export type LinkedRecordKind = "task" | "decision" | "document";

type BadgeVariant = "default" | "secondary" | "success" | "warning" | "destructive" | "outline";

const KIND_META: Record<LinkedRecordKind, { label: string; fallbackTitle: string; icon: typeof FileText }> = {
  task: { label: "Task", fallbackTitle: "Untitled task", icon: CheckSquare },
  decision: { label: "Decision", fallbackTitle: "Untitled decision", icon: BookOpenCheck },
  document: { label: "Document", fallbackTitle: "Untitled document", icon: FileText },
};

function statusPresentation(kind: LinkedRecordKind, status?: string): { label: string; variant: BadgeVariant } | null {
  if (!status) return null;
  if (kind === "decision") {
    if (status === "DECIDED") return { label: "Decided", variant: "success" };
    if (status === "DRAFT") return { label: "Draft", variant: "warning" };
    if (status === "SUPERSEDED") return { label: "Superseded", variant: "outline" };
  }
  if (kind === "task") {
    if (status === "COMPLETED") return { label: "Completed", variant: "success" };
    if (status === "IN_REVIEW") return { label: "In review", variant: "warning" };
    if (status === "IN_PROGRESS") return { label: "In progress", variant: "secondary" };
    if (status === "TODO") return { label: "Todo", variant: "outline" };
  }
  return { label: status.toLowerCase().replace(/_/g, " "), variant: "outline" };
}

/** Displays a connected Task, Decision, or Document with type icon, semantic status, and link. */
export function LinkedRecordRow({
  kind,
  title,
  href,
  status,
  onNavigate,
  action,
  compact = false,
  className,
}: {
  kind: LinkedRecordKind;
  title?: string | null;
  href: string;
  status?: string;
  onNavigate?: (event: MouseEvent<HTMLAnchorElement>) => void;
  action?: ReactNode;
  compact?: boolean;
  className?: string;
}) {
  const meta = KIND_META[kind];
  const Icon = meta.icon;
  const badge = statusPresentation(kind, status);
  const displayTitle = title?.trim() ? title : meta.fallbackTitle;

  return (
    <div
      className={cn(
        "flex items-center justify-between gap-3 rounded-lg border border-border bg-background/80 transition-colors hover:border-primary/35 hover:bg-muted/40",
        compact ? "px-3 py-2" : "px-3.5 py-2.5",
        className,
      )}
    >
      <div className="flex min-w-0 flex-1 items-start gap-2.5">
        <span
          aria-hidden="true"
          className={cn(
            "mt-0.5 flex shrink-0 items-center justify-center rounded-md bg-muted text-muted-foreground",
            compact ? "size-6" : "size-7",
          )}
        >
          <Icon className="size-3.5" />
        </span>
        <div className="min-w-0 flex-1">
          <div className="flex flex-wrap items-center gap-1.5">
            <span className="text-[11px] font-medium text-muted-foreground">{meta.label}</span>
            {badge && (
              <Badge variant={badge.variant} className="px-1.5 py-0 text-[11px]">
                {badge.label}
              </Badge>
            )}
          </div>
          <Link
            href={href}
            onClick={onNavigate}
            className="mt-0.5 inline-flex max-w-full items-center gap-1 break-words rounded-sm text-sm font-medium text-foreground underline-offset-4 hover:text-primary hover:underline focus-visible:outline-2 focus-visible:outline-ring"
          >
            <span>{displayTitle}</span>
            <ArrowUpRight aria-hidden="true" className="size-3.5 shrink-0 text-muted-foreground" />
          </Link>
        </div>
      </div>
      {action && <div className="shrink-0">{action}</div>}
    </div>
  );
}
