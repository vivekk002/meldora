"use client";

import { useEffect, useState } from "react";
import { format } from "date-fns";
import { ArrowRight, Check, CheckSquare, Loader2, Pencil, Trash2, Users, X } from "lucide-react";
import { Priority, TaskStatus } from "@prisma/client";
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
import { Sheet, SheetContent, SheetDescription, SheetTitle } from "../ui/sheet";
import { ConfirmDialog } from "../ui/confirm-dialog";
import { TaskItem } from "@/types/types";
import { TaskIssues } from "./task-issues";
import { TaskDecisions } from "./task-decisions";
import { TaskGitHubLinks } from "./task-github-links";
import { CopyWorkLink } from "@/components/dashboard/copy-work-link";
import { TaskDocuments } from "@/components/documents/task-documents";
import { Assignees, assignedNames, type AssigneeOption } from "./assignees";
import {
  PRIORITY_OPTIONS,
  STATUS_OPTIONS,
  PriorityIcon,
  StatusIcon,
  assigneeInitials,
  formatDueDate,
  priorityMeta,
  statusMeta,
} from "./task-meta";
import { TASK_DESCRIPTION_MAX_LENGTH, TASK_TITLE_MAX_LENGTH } from "@/lib/task-limits";

interface TaskDialogueProps {
  open: boolean;
  setOpen: (open: boolean) => void;
  members: AssigneeOption[];
  task: TaskItem;
  workspaceId?: string;
  onDeleted: () => void;
  onUpdated: (task: TaskItem) => void;
  canWrite: boolean;
  canManageDecisions?: boolean;
  canManageDocuments?: boolean;
}

export default function TaskDialogue({
  open,
  setOpen,
  task,
  members,
  workspaceId,
  onDeleted,
  onUpdated,
  canWrite,
  canManageDecisions = canWrite,
  canManageDocuments = canWrite,
}: TaskDialogueProps) {
  const [base, setBase] = useState<TaskItem>(task);
  const [counts, setCounts] = useState(() => task.linkedCounts ?? { decisions: 0, documents: 0, pulls: 0, issues: 0, deployments: 0 });
  const [editingContent, setEditingContent] = useState(false);
  const [editingAssignees, setEditingAssignees] = useState(false);
  const [title, setTitle] = useState(task.title);
  const [description, setDescription] = useState(task.description ?? "");
  const [assigneeIds, setAssigneeIds] = useState<string[]>(() => task.assignees?.map((a) => a.userId) ?? []);
  const [savingInline, setSavingInline] = useState(false);
  const [savedNotice, setSavedNotice] = useState(false);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [deleteConfirmOpen, setDeleteConfirmOpen] = useState(false);
  const [latest, setLatest] = useState<TaskItem | null>(null);
  const [pendingPatch, setPendingPatch] = useState<Record<string, unknown> | null>(null);

  useEffect(() => {
    if (task.version !== base.version && !editingContent && !editingAssignees && !latest) {
      setBase(task);
      setTitle(task.title);
      setDescription(task.description ?? "");
      setAssigneeIds(task.assignees?.map((a) => a.userId) ?? []);
    }
  }, [task, base.version, editingContent, editingAssignees, latest]);

  const contentDirty =
    editingContent &&
    (title.trim() !== base.title || (description.trim() || null) !== base.description);

  const assigneesDirty =
    editingAssignees &&
    JSON.stringify([...assigneeIds].sort()) !==
      JSON.stringify((base.assignees?.map((a) => a.userId) ?? []).sort());

  const dirty = contentDirty || assigneesDirty;

  useEffect(() => {
    if (!dirty) return;
    const guard = (event: Event) => {
      if (!window.confirm("Your task changes are not saved. Switch anyway?")) event.preventDefault();
    };
    window.addEventListener("meldora:before-context-change", guard);
    return () => window.removeEventListener("meldora:before-context-change", guard);
  }, [dirty]);

  if (!open) return null;

  const flashSaved = () => {
    setSavedNotice(true);
    setTimeout(() => setSavedNotice(false), 1600);
  };

  const close = () => {
    if (loading || savingInline || (dirty && !window.confirm("Discard your unsaved task changes?"))) return;
    setEditingContent(false);
    setEditingAssignees(false);
    setOpen(false);
  };

  const patchTask = async (patch: Record<string, unknown>, inline = false): Promise<boolean> => {
    if (latest) return false;
    setError("");
    if (inline) setSavingInline(true);
    else setLoading(true);
    try {
      const res = await fetch(`/api/v1/tasks/${encodeURIComponent(base.id)}`, {
        method: "PUT",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ ...patch, expectedVersion: base.version }),
      });
      if (res.status === 409) {
        const fresh = await fetch(`/api/v1/tasks/${encodeURIComponent(base.id)}`, { cache: "no-store" });
        if (!fresh.ok) throw new Error("This task changed. Could not load the current version. Try saving again.");
        setPendingPatch(patch);
        setLatest(await fresh.json());
        return false;
      }
      if (!res.ok) {
        throw new Error((await res.json().catch(() => null))?.error || "Could not save the task.");
      }
      const saved = (await res.json()) as TaskItem;
      const merged = { ...base, ...saved };
      setBase(merged);
      setTitle(merged.title);
      setDescription(merged.description ?? "");
      setAssigneeIds(merged.assignees?.map((a) => a.userId) ?? []);
      onUpdated(merged);
      flashSaved();
      return true;
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not save the task.");
      return false;
    } finally {
      if (inline) setSavingInline(false);
      else setLoading(false);
    }
  };

  const reconcile = (keepChanges: boolean) => {
    if (!latest) return;
    setBase(latest);
    onUpdated(latest);
    if (keepChanges && pendingPatch) {
      if (typeof pendingPatch.title === "string") setTitle(pendingPatch.title);
      if ("description" in pendingPatch) setDescription((pendingPatch.description as string | null) ?? "");
      if (Array.isArray(pendingPatch.assigneeIds)) setAssigneeIds(pendingPatch.assigneeIds as string[]);
      setEditingContent("title" in pendingPatch || "description" in pendingPatch);
      setEditingAssignees("assigneeIds" in pendingPatch);
    } else {
      setTitle(latest.title);
      setDescription(latest.description ?? "");
      setAssigneeIds(latest.assignees?.map((a) => a.userId) ?? []);
      setEditingContent(false);
      setEditingAssignees(false);
    }
    setPendingPatch(null);
    setLatest(null);
    setError("");
  };

  const handleSaveContent = async () => {
    if (!title.trim() || !contentDirty || loading) return;
    const patch: Record<string, unknown> = {};
    if (title.trim() !== base.title) patch.title = title.trim();
    const nextDesc = description.trim() || null;
    if (nextDesc !== base.description) patch.description = nextDesc;
    const ok = await patchTask(patch, false);
    if (ok) setEditingContent(false);
  };

  const handleSaveAssignees = async () => {
    if (!assigneesDirty || loading) return;
    const ok = await patchTask({ assigneeIds }, true);
    if (ok) setEditingAssignees(false);
  };

  const handleDelete = async () => {
    setError("");
    setLoading(true);
    try {
      const res = await fetch(`/api/v1/tasks/${encodeURIComponent(base.id)}`, {
        method: "DELETE",
      });
      if (res.ok) {
        setDeleteConfirmOpen(false);
        setOpen(false);
        onDeleted();
      } else {
        throw new Error((await res.json().catch(() => null))?.error || "Could not delete the task.");
      }
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not delete the task.");
      setDeleteConfirmOpen(false);
    } finally {
      setLoading(false);
    }
  };

  const suggestComplete =
    canWrite && base.status !== "COMPLETED"
      ? () => void patchTask({ status: "COMPLETED" }, true)
      : undefined;

  const sMeta = statusMeta(base.status);
  const pMeta = priorityMeta(base.priority);
  const due = formatDueDate(base.dueDate, base.status);
  const people = assigneeInitials(base, members);
  const shortRef = base.id.slice(-6).toUpperCase();
  const busy = loading || savingInline;

  return (
    <>
      <Sheet open={open} onOpenChange={(value) => { if (!value) close(); }}>
        <SheetContent
          side="right"
          hideCloseButton
          className="flex h-dvh w-full flex-col gap-0 border-l border-border bg-card p-0 shadow-2xl sm:max-w-2xl lg:max-w-4xl"
        >
          <SheetTitle className="sr-only">{base.title}</SheetTitle>
          <SheetDescription className="sr-only">
            View or edit this task, its properties, and its linked documents, decisions, and GitHub items.
          </SheetDescription>

          {/* Quiet top breadcrumb & actions bar */}
          <header className="flex h-13 shrink-0 items-center justify-between gap-3 border-b border-border bg-card px-5 lg:px-6">
            <div className="flex min-w-0 items-center gap-2 text-xs text-muted-foreground">
              <CheckSquare className="size-3.5 shrink-0 text-primary" aria-hidden="true" />
              <span className="font-medium text-foreground">Task</span>
              <span aria-hidden="true" className="text-border">/</span>
              <span className="font-mono text-[11px] tabular-nums">{shortRef}</span>

              {savingInline && (
                <span className="ml-2 inline-flex items-center gap-1 text-muted-foreground" role="status">
                  <Loader2 className="size-3 animate-spin" aria-hidden="true" />
                  Saving…
                </span>
              )}
              {!savingInline && savedNotice && (
                <span className="ml-2 inline-flex items-center gap-1 font-medium text-primary" role="status">
                  <Check className="size-3" aria-hidden="true" />
                  Saved
                </span>
              )}
            </div>

            <div className="flex shrink-0 items-center gap-1.5">
              <CopyWorkLink kind="task" id={base.id} />
              {canWrite && (
                <Button
                  type="button"
                  variant="ghost"
                  size="icon"
                  disabled={busy}
                  aria-label="Delete task"
                  title="Delete task"
                  className="size-8 text-muted-foreground hover:bg-destructive/10 hover:text-destructive"
                  onClick={() => setDeleteConfirmOpen(true)}
                >
                  <Trash2 className="size-4" />
                </Button>
              )}
              <span aria-hidden="true" className="mx-0.5 h-4 w-px bg-border" />
              <Button
                type="button"
                variant="ghost"
                size="icon"
                aria-label="Close task panel"
                title="Close"
                className="size-8 text-muted-foreground hover:text-foreground"
                onClick={close}
              >
                <X className="size-4" />
              </Button>
            </div>
          </header>

          {/* Two-column body: primary reading/writing pane + calm properties rail */}
          <div className="flex min-h-0 flex-1 flex-col overflow-y-auto lg:flex-row lg:overflow-hidden">
            {/* Left primary column */}
            <div className="min-w-0 flex-1 px-5 py-6 lg:overflow-y-auto lg:px-7 lg:py-7">
              {error && (
                <div role="alert" className="mb-5 rounded-lg border border-destructive/30 bg-destructive/10 px-3.5 py-2.5 text-sm text-destructive">
                  {error}
                </div>
              )}

              {latest && (
                <div role="alert" className="mb-5 space-y-3 rounded-xl border border-copper/40 bg-copper-soft/50 p-3.5 text-sm">
                  <p className="font-medium text-foreground">
                    Another teammate updated this task. Review their latest version before saving.
                  </p>
                  <div className="max-h-32 overflow-auto rounded-lg border border-border bg-card p-2.5 text-xs whitespace-pre-wrap break-words">
                    <strong className="text-foreground">{latest.title}</strong>
                    <p className="mt-1 text-muted-foreground">{assignedNames(latest, members)}</p>
                    <p className="mt-1 text-muted-foreground">{latest.description || "No description"}</p>
                    <p className="mt-1 text-muted-foreground">
                      {latest.status.replaceAll("_", " ")} · {latest.priority} ·{" "}
                      {latest.dueDate ? format(new Date(latest.dueDate), "MMM d, yyyy") : "No due date"}
                    </p>
                  </div>
                  <div className="flex flex-wrap gap-2">
                    <Button size="sm" variant="outline" onClick={() => reconcile(false)}>
                      Use latest
                    </Button>
                    <Button size="sm" onClick={() => reconcile(true)}>
                      Keep my edits
                    </Button>
                  </div>
                </div>
              )}

              {/* Primary content hierarchy: Title -> Description */}
              {!editingContent ? (
                <div className="space-y-6">
                  <div className="group flex items-start justify-between gap-4">
                    <h2
                      className={`min-w-0 break-words text-2xl font-semibold tracking-tight leading-tight ${
                        base.status === "COMPLETED" ? "text-muted-foreground line-through decoration-muted-foreground/40" : "text-foreground"
                      }`}
                    >
                      {base.title}
                    </h2>
                    {canWrite && (
                      <Button
                        type="button"
                        variant="ghost"
                        size="sm"
                        className="h-8 shrink-0 gap-1.5 text-xs text-muted-foreground opacity-80 hover:opacity-100 hover:text-foreground"
                        onClick={() => {
                          setTitle(base.title);
                          setDescription(base.description ?? "");
                          setEditingContent(true);
                          setError("");
                        }}
                      >
                        <Pencil className="size-3.5" />
                        Edit
                      </Button>
                    )}
                  </div>

                  <section aria-label="Description" className="space-y-2">
                    <h3 className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Description
                    </h3>
                    {base.description ? (
                      <p className="max-w-[65ch] whitespace-pre-wrap break-words text-sm leading-7 text-foreground/90">
                        {base.description}
                      </p>
                    ) : canWrite ? (
                      <button
                        type="button"
                        onClick={() => {
                          setTitle(base.title);
                          setDescription("");
                          setEditingContent(true);
                        }}
                        className="w-full rounded-lg border border-dashed border-border bg-muted/20 px-4 py-3 text-left text-sm text-muted-foreground transition-colors hover:border-primary/40 hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
                      >
                        Add a description…
                      </button>
                    ) : (
                      <p className="text-sm text-muted-foreground">No description provided.</p>
                    )}
                  </section>
                </div>
              ) : (
                <form
                  onSubmit={(event) => {
                    event.preventDefault();
                    void handleSaveContent();
                  }}
                  className="space-y-4 rounded-xl border border-border bg-muted/20 p-4"
                >
                  <div className="space-y-1.5">
                    <Label htmlFor="drawer-task-title" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Title
                    </Label>
                    <Input
                      id="drawer-task-title"
                      maxLength={TASK_TITLE_MAX_LENGTH}
                      value={title}
                      onChange={(event) => setTitle(event.target.value)}
                      placeholder="Task title"
                      disabled={busy}
                      className="bg-background text-base font-medium"
                    />
                  </div>
                  <div className="space-y-1.5">
                    <Label htmlFor="drawer-task-description" className="text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                      Description
                    </Label>
                    <textarea
                      id="drawer-task-description"
                      maxLength={TASK_DESCRIPTION_MAX_LENGTH}
                      rows={6}
                      value={description}
                      onChange={(event) => setDescription(event.target.value)}
                      placeholder="Add context, acceptance criteria, or notes…"
                      disabled={busy}
                      className="w-full rounded-md border border-input bg-background px-3 py-2.5 text-sm leading-6 placeholder:text-muted-foreground focus-visible:border-ring focus-visible:outline-none focus-visible:ring-[3px] focus-visible:ring-ring/40"
                    />
                  </div>
                  <div className="flex items-center gap-2">
                    <Button type="submit" size="sm" disabled={busy || !title.trim() || !contentDirty || Boolean(latest)}>
                      {loading ? "Saving…" : "Save changes"}
                    </Button>
                    <Button
                      type="button"
                      variant="ghost"
                      size="sm"
                      disabled={busy}
                      onClick={() => {
                        if (!contentDirty || window.confirm("Discard your unsaved task changes?")) {
                          setTitle(base.title);
                          setDescription(base.description ?? "");
                          setEditingContent(false);
                          setLatest(null);
                          setPendingPatch(null);
                          setError("");
                        }
                      }}
                    >
                      Cancel
                    </Button>
                  </div>
                </form>
              )}

              {/* Guided flow chain summary + unified linked context sections */}
              <div className="mt-8 space-y-6 border-t border-border pt-6">
                <div
                  aria-label="Linked work chain"
                  className="flex flex-wrap items-center gap-1.5 rounded-lg border border-border/80 bg-muted/25 px-3 py-2 text-[11px] font-medium text-muted-foreground"
                >
                  <span className="text-foreground">Task</span>
                  <ArrowRight className="size-3 text-muted-foreground/60" aria-hidden="true" />
                  <span className={counts.decisions > 0 ? "text-foreground" : ""}>
                    {counts.decisions} {counts.decisions === 1 ? "Decision" : "Decisions"}
                  </span>
                  <ArrowRight className="size-3 text-muted-foreground/60" aria-hidden="true" />
                  <span className={counts.documents > 0 ? "text-foreground" : ""}>
                    {counts.documents} {counts.documents === 1 ? "Doc" : "Docs"}
                  </span>
                  <ArrowRight className="size-3 text-muted-foreground/60" aria-hidden="true" />
                  <span className={counts.pulls > 0 ? "text-foreground" : ""}>
                    {counts.pulls} {counts.pulls === 1 ? "PR" : "PRs"}
                  </span>
                  <ArrowRight className="size-3 text-muted-foreground/60" aria-hidden="true" />
                  <span className={counts.deployments > 0 ? "text-foreground" : ""}>
                    {counts.deployments} {counts.deployments === 1 ? "Deploy" : "Deploys"}
                  </span>
                </div>

                <TaskDecisions
                  taskId={base.id}
                  taskTitle={base.title}
                  canCreate={canManageDecisions}
                  onCountChange={(decisions) => setCounts((current) => (current.decisions === decisions ? current : { ...current, decisions }))}
                />
                <TaskDocuments
                  taskId={base.id}
                  workspaceId={canManageDocuments ? workspaceId : undefined}
                  canWrite={canWrite}
                  onCountChange={(documents) => setCounts((current) => (current.documents === documents ? current : { ...current, documents }))}
                />
                <TaskGitHubLinks
                  taskId={base.id}
                  canWrite={canWrite}
                  suggest={suggestComplete}
                  onCountsChange={({ pulls, deployments }) =>
                    setCounts((current) =>
                      current.pulls === pulls && current.deployments === deployments
                        ? current
                        : { ...current, pulls, deployments },
                    )
                  }
                />
                <TaskIssues taskId={base.id} canWrite={canWrite} suggest={suggestComplete} />
              </div>
            </div>

            {/* Right quiet properties inspector rail */}
            <aside
              aria-label="Task properties"
              className="min-w-0 shrink-0 overflow-x-hidden border-t border-border bg-muted/20 px-5 py-5 lg:w-72 lg:overflow-y-auto lg:border-t-0 lg:border-l lg:px-5 lg:py-6"
            >
              <h3 className="mb-3 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                Details
              </h3>

              <dl className="min-w-0 space-y-1.5 text-sm">
                {/* Status */}
                <div className="grid min-h-9 min-w-0 grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-2">
                  <dt className="text-xs text-muted-foreground">Status</dt>
                  <dd className="min-w-0">
                    {canWrite ? (
                      <Select
                        value={base.status}
                        disabled={busy || Boolean(latest)}
                        onValueChange={(value) => void patchTask({ status: value as TaskStatus }, true)}
                      >
                        <SelectTrigger className="h-8 w-full min-w-0 border-transparent bg-transparent px-2 text-xs font-medium shadow-none transition-colors hover:border-border hover:bg-background">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {STATUS_OPTIONS.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              <span className="inline-flex items-center gap-2">
                                <StatusIcon status={option.value} className="size-3.5" />
                                {option.label}
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2 text-xs font-medium text-foreground">
                        <StatusIcon status={base.status} className="size-3.5" />
                        {sMeta.label}
                      </span>
                    )}
                  </dd>
                </div>

                {/* Priority */}
                <div className="grid min-h-9 min-w-0 grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-2">
                  <dt className="text-xs text-muted-foreground">Priority</dt>
                  <dd className="min-w-0">
                    {canWrite ? (
                      <Select
                        value={base.priority}
                        disabled={busy || Boolean(latest)}
                        onValueChange={(value) => void patchTask({ priority: value as Priority }, true)}
                      >
                        <SelectTrigger className="h-8 w-full min-w-0 border-transparent bg-transparent px-2 text-xs font-medium shadow-none transition-colors hover:border-border hover:bg-background">
                          <SelectValue />
                        </SelectTrigger>
                        <SelectContent>
                          {PRIORITY_OPTIONS.map((option) => (
                            <SelectItem key={option.value} value={option.value}>
                              <span className="inline-flex items-center gap-2">
                                <PriorityIcon priority={option.value} className="size-3.5" />
                                {option.label}
                              </span>
                            </SelectItem>
                          ))}
                        </SelectContent>
                      </Select>
                    ) : (
                      <span className="inline-flex items-center gap-1.5 px-2 text-xs font-medium text-foreground">
                        <PriorityIcon priority={base.priority} className="size-3.5" />
                        {pMeta.label}
                      </span>
                    )}
                  </dd>
                </div>

                {/* Due date */}
                <div className="grid min-h-9 min-w-0 grid-cols-[4.5rem_minmax(0,1fr)] items-center gap-2">
                  <dt className="text-xs text-muted-foreground">Due date</dt>
                  <dd className="min-w-0">
                    {canWrite ? (
                      <DatePicker
                        id="drawer-task-due-date"
                        date={base.dueDate ? new Date(base.dueDate) : undefined}
                        setDate={(nextDate) =>
                          void patchTask({ dueDate: nextDate ? nextDate.toISOString() : null }, true)
                        }
                        dateFormat="MMM d, yyyy"
                        placeholder="No due date"
                        className="h-8 border-transparent bg-transparent px-2 text-xs font-medium shadow-none transition-colors hover:border-border hover:bg-background"
                      />
                    ) : (
                      <span className={`px-2 text-xs tabular-nums ${due.overdue ? "font-medium text-destructive" : "text-foreground"}`}>
                        {base.dueDate ? format(new Date(base.dueDate), "MMM d, yyyy") : "None"}
                      </span>
                    )}
                  </dd>
                </div>

                {/* Assignees */}
                <div className="pt-2">
                  <div className="mb-1.5 flex items-center justify-between gap-2">
                    <dt className="text-xs text-muted-foreground">Assignees</dt>
                    {canWrite && !editingAssignees && (
                      <button
                        type="button"
                        disabled={busy}
                        onClick={() => {
                          setAssigneeIds(base.assignees?.map((a) => a.userId) ?? []);
                          setEditingAssignees(true);
                        }}
                        className="text-xs font-medium text-primary underline-offset-4 hover:underline disabled:opacity-50"
                      >
                        Edit
                      </button>
                    )}
                  </div>
                  <dd>
                    {!editingAssignees ? (
                      people.length > 0 ? (
                        <ul className="space-y-1.5">
                          {people.map((person, index) => (
                            <li key={`${person.label}-${index}`} className="flex items-center gap-2 text-xs text-foreground">
                              <span
                                className="grid size-6 shrink-0 place-items-center rounded-full border border-border bg-accent text-[10px] font-semibold text-accent-foreground"
                                aria-hidden="true"
                              >
                                {person.initials}
                              </span>
                              <span className="truncate">{person.label}</span>
                            </li>
                          ))}
                        </ul>
                      ) : (
                        <p className="inline-flex items-center gap-1.5 text-xs text-muted-foreground">
                          <Users className="size-3.5" aria-hidden="true" />
                          Unassigned
                        </p>
                      )
                    ) : (
                      <div className="space-y-2 rounded-lg border border-border bg-card p-2.5">
                        <Assignees members={members} ids={assigneeIds} onChange={setAssigneeIds} />
                        <div className="flex items-center gap-2">
                          <Button
                            type="button"
                            size="xs"
                            disabled={busy || !assigneesDirty}
                            onClick={() => void handleSaveAssignees()}
                          >
                            Apply
                          </Button>
                          <Button
                            type="button"
                            variant="ghost"
                            size="xs"
                            disabled={busy}
                            onClick={() => {
                              setAssigneeIds(base.assignees?.map((a) => a.userId) ?? []);
                              setEditingAssignees(false);
                            }}
                          >
                            Cancel
                          </Button>
                        </div>
                      </div>
                    )}
                  </dd>
                </div>
              </dl>

              {/* Quiet provenance footer */}
              <div className="mt-6 space-y-2 border-t border-border/80 pt-4 text-xs text-muted-foreground">
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <span className="shrink-0">Created by</span>
                  <span className="min-w-0 truncate font-medium text-foreground">{base.creator.name ?? "Unknown"}</span>
                </div>
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <span className="shrink-0">Created</span>
                  <span className="shrink-0 tabular-nums">{format(new Date(base.createdAt), "MMM d, yyyy")}</span>
                </div>
                <div className="flex min-w-0 items-center justify-between gap-2">
                  <span className="shrink-0">Updated</span>
                  <span className="shrink-0 tabular-nums">{format(new Date(base.updatedAt), "MMM d, yyyy")}</span>
                </div>
              </div>
            </aside>
          </div>
        </SheetContent>
      </Sheet>

      <ConfirmDialog
        open={deleteConfirmOpen}
        onOpenChange={setDeleteConfirmOpen}
        title="Delete task?"
        description={`This permanently deletes “${base.title}” and removes its links to documents and decisions.`}
        confirmLabel={loading ? "Deleting..." : "Delete task"}
        busy={loading}
        onConfirm={handleDelete}
      />
    </>
  );
}
