"use client";

import { useCallback, useState, useSyncExternalStore, type ReactNode } from "react";
import Link from "next/link";
import { Check, Circle, X } from "lucide-react";

type Props = {
  userId: string;
  workspaceId: string;
  hasProject: boolean;
  hasWork: boolean;
  hasTeam: boolean;
  hasInvitation: boolean;
  isAdmin: boolean;
  canCreateTask: boolean;
  canCreateDocument: boolean;
  canCreateDecision: boolean;
  headerLeft: ReactNode;
  headerStats: ReactNode;
};

const eventName = "meldora:onboarding-change";

export function GettingStarted({ userId, workspaceId, hasProject, hasWork, hasTeam, hasInvitation, isAdmin, canCreateTask, canCreateDocument, canCreateDecision, headerLeft, headerStats }: Props) {
  const storageKey = `meldora:getting-started:v1:${userId}:${workspaceId}`;
  const allCoreComplete = hasProject && hasWork;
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
  const coreCompleted = 1 + Number(hasProject) + Number(hasWork);
  const canCreateWork = canCreateTask || canCreateDocument || canCreateDecision;
  const creationOptions = [canCreateTask && "a task", canCreateDocument && "a document", canCreateDecision && "a decision"].filter(Boolean);
  const creationText = creationOptions.length > 1 ? `${creationOptions.slice(0, -1).join(", ")} or ${creationOptions.at(-1)}` : creationOptions[0];
  const steps = [
    { id: "workspace", title: "Workspace ready", description: "Your workspace is where your team comes together.", done: true },
    { id: "project", title: hasProject ? "Project ready" : "Choose a project", description: hasProject ? "A project is available for your work and conversations." : isAdmin ? "Create a project to organize work and conversations." : "Ask a workspace admin for access to project work.", done: hasProject, href: "/dashboard/projects", action: "View projects" },
    { id: "team", title: isAdmin ? "Bring in your team" : "Meet your team", description: hasTeam ? "Other people are already in this workspace." : isAdmin ? hasInvitation ? "An invitation has been created. Share the link so your teammate can join." : "Invite a teammate now or come back to this later." : "See who is in your workspace.", done: hasTeam || (isAdmin && hasInvitation), href: "/dashboard/team", action: "Open team", optional: true },
    { id: "work", title: canCreateWork ? "Start your first piece of work" : "Explore project work", description: hasWork ? "A task, document or decision is available in an accessible project." : canCreateWork ? `Choose a project below, then use Quick actions to start ${creationText}.` : "Open an accessible project to see its tasks, documents and decisions.", done: hasWork, href: hasProject ? canCreateWork ? "#quick-actions-heading" : "#workspace-projects-heading" : "/dashboard/projects", action: hasProject ? canCreateWork ? "Go to quick actions" : "View projects" : "View projects" },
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
                    <p className="text-xs leading-5 text-muted-foreground">{step.description}</p>
                  </div>
                  {step.href && (!step.done || step.id === "team") && (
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
