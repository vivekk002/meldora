"use client";

import { useCallback, useState, useSyncExternalStore, type ReactNode } from "react";
import { templatePath } from "@/lib/decision-template";
import Link from "./intent-link";
import { Check, Circle, X } from "lucide-react";

type Props = {
  userId: string;
  workspaceId: string;
  hasProject: boolean;
  projectName?: string;
  decisionId?: string;
  hasLinkedWork: boolean;
  hasTeam: boolean;
  hasInvitation: boolean;
  isAdmin: boolean;
  canCreateDecision: boolean;
  headerLeft: ReactNode;
  headerStats: ReactNode;
};

const eventName = "meldora:onboarding-change";

export function GettingStarted({ userId, workspaceId, hasProject, projectName, decisionId, hasLinkedWork, hasTeam, hasInvitation, isAdmin, canCreateDecision, headerLeft, headerStats }: Props) {
  const storageKey = `meldora:getting-started:v2:${userId}:${workspaceId}`;
  const allCoreComplete = hasProject && hasLinkedWork;
  const [override, setOverride] = useState<boolean | null>(null);
  const subscribe = useCallback((listener: () => void) => {
    window.addEventListener("storage", listener);
    window.addEventListener(eventName, listener);
    return () => { window.removeEventListener("storage", listener); window.removeEventListener(eventName, listener); };
  }, []);
  const snapshot = useCallback(() => {
    try {
      const value = window.localStorage.getItem(storageKey);
      if (value === "hidden") return false;
      if (value === "shown") return true;
    } catch { /* The guide still works for this page when storage is unavailable. */ }
    return !allCoreComplete;
  }, [storageKey, allCoreComplete]);
  const storedVisible = useSyncExternalStore(subscribe, snapshot, () => false);
  const visible = override ?? storedVisible;
  function setVisible(value: boolean) {
    setOverride(value);
    try { window.localStorage.setItem(storageKey, value ? "shown" : "hidden"); window.dispatchEvent(new Event(eventName)); } catch { /* Keep the choice for this page. */ }
  }
  const coreCompleted = Number(hasProject) + Number(Boolean(decisionId)) + Number(hasLinkedWork);
  const record = decisionId ? `/dashboard/decisions?decision=${encodeURIComponent(decisionId)}` : "/dashboard/decisions";
  const steps = [
    { id: "project", title: hasProject ? "Project ready" : "Choose a project",
      description: projectName ? `You’re working in ${projectName}.` : isAdmin ? "Create a project to organize your work." : "Ask an admin for access to project work.",
      done: hasProject, href: "/dashboard/projects", action: "View projects" },
    { id: "decision", title: canCreateDecision ? "Record a decision" : "Explore decisions",
      description: decisionId ? "Your project has a recorded decision." : canCreateDecision ? "Adapt the upload example, save a draft and mark it decided when the team agrees." : "Look for a choice your team has made and read the rationale.",
      done: Boolean(decisionId), href: hasProject ? canCreateDecision && !decisionId ? templatePath : record : undefined, action: canCreateDecision && !decisionId ? "Use the template" : "Open decisions" },
    { id: "link", title: canCreateDecision ? "Connect the work" : "Follow a link",
      description: hasLinkedWork ? "Open the decision to find its task or document." : canCreateDecision ? "Create a task or document, then edit the decision to link it under Related tasks or Related documents." : "Look for tasks or documents linked to a decision.",
      done: hasLinkedWork, href: decisionId ? record : undefined, action: "Open decision" },
    { id: "team", title: isAdmin ? "Invite a teammate" : "Meet your team", optional: true,
      description: hasTeam ? "Copy the decision link and ask a teammate to find the rejected option." : hasInvitation ? "Share the invitation link so a teammate can join." : isAdmin ? "Choose their project and role, then share the invitation link." : "Find teammates in this workspace.",
      done: hasTeam, href: "/dashboard/team", action: isAdmin && !hasTeam ? "Manage invites" : "Open team" },
  ];
  return (
    <>
      <header className="flex flex-col gap-5 border-b border-border pb-5 lg:flex-row lg:items-center lg:justify-between">
        {headerLeft}
        <div className="flex flex-wrap items-center gap-3 lg:shrink-0">
          {!visible && (
            <button
              type="button"
              onClick={() => setVisible(true)}
              className="inline-flex h-9 items-center rounded-lg border border-border bg-card px-3 text-xs font-medium text-muted-foreground transition-colors hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"
            >
              Show getting started
            </button>
          )}
          {headerStats}
        </div>
      </header>
      {visible && (
        <section aria-labelledby="getting-started-heading" className="min-w-0">
          <div className="rounded-xl border border-border bg-card p-4 sm:p-5">
            <div className="flex items-center justify-between gap-4">
              <div className="min-w-0">
                <div className="flex flex-wrap items-baseline gap-x-2.5 gap-y-1">
                  <h2 id="getting-started-heading" className="text-base font-semibold">Get started</h2>
                  <span className="text-xs tabular-nums text-muted-foreground">{coreCompleted} of 3 essentials ready</span>
                </div>
                <p className="mt-0.5 text-xs text-muted-foreground">Team invitations are optional.</p>
              </div>
              <div className="flex items-center gap-1">
                <button type="button" onClick={() => setVisible(false)} className="inline-flex min-h-8 items-center rounded-md px-2.5 text-xs text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring">Skip for now</button>
                <button type="button" aria-label="Hide getting started" onClick={() => setVisible(false)} className="flex size-8 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"><X className="size-4" /></button>
              </div>
            </div>
            <ol className="mt-4 grid gap-3 sm:grid-cols-2 lg:grid-cols-4">
              {steps.map((step) => (
                <li key={step.id} className={`flex flex-col justify-between gap-2 rounded-lg border p-3.5 ${step.done ? "border-border/70 bg-background/40" : "border-primary/25 bg-accent/20"}`}>
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className={`inline-flex items-center gap-1.5 text-xs font-medium ${step.done ? "text-primary" : "text-muted-foreground"}`}>
                        {step.done ? <Check className="size-4" aria-hidden="true" /> : <Circle className="size-4" aria-hidden="true" />}
                        {step.done ? "Ready" : step.optional ? "Optional" : "To do"}
                      </span>
                    </div>
                    <h3 className="text-sm font-medium text-foreground">{step.title}</h3>
                    <p className="break-words text-xs leading-5 text-muted-foreground">{step.description}</p>
                  </div>
                  {step.href && (!step.done || step.id !== "project") && (
                    <Link href={step.href} className="inline-flex min-h-8 items-center text-xs font-medium text-primary underline-offset-4 hover:underline">
                      {step.action}
                    </Link>
                  )}
                </li>
              ))}
            </ol>
          </div>
        </section>
      )}
    </>
  );
}
