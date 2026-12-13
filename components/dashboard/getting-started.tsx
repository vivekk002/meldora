"use client";

import { useCallback, useState, useSyncExternalStore } from "react";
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
};

const eventName = "meldora:onboarding-change";

export function GettingStarted({ userId, workspaceId, hasProject, hasWork, hasTeam, hasInvitation, isAdmin, canCreateTask, canCreateDocument, canCreateDecision }: Props) {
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
  return <section aria-labelledby="getting-started-heading" className="min-w-0">
    {!visible ? <button type="button" onClick={() => setVisible(true)} className="inline-flex min-h-10 items-center text-sm font-medium text-primary underline-offset-4 hover:underline focus-visible:outline-2 focus-visible:outline-ring">Show getting started</button> : <div className="rounded-xl border border-border bg-card p-5 sm:p-6">
      <div className="flex items-start justify-between gap-4"><div><h2 id="getting-started-heading" className="text-lg font-semibold">Get started</h2><p className="mt-1 text-sm text-muted-foreground">{coreCompleted} of 3 essentials ready. Team invitations are optional.</p></div><button type="button" aria-label="Hide getting started" onClick={() => setVisible(false)} className="flex size-10 shrink-0 items-center justify-center rounded-md text-muted-foreground hover:bg-accent hover:text-foreground focus-visible:outline-2 focus-visible:outline-ring"><X className="size-4" /></button></div>
      <ol className="mt-4 divide-y divide-border">{steps.map((step) => <li key={step.id} className="flex items-start gap-3 py-4 first:pt-1 last:pb-1"><span className={step.done ? "mt-0.5 text-primary" : "mt-0.5 text-muted-foreground"}>{step.done ? <Check className="size-5" aria-hidden="true" /> : <Circle className="size-5" aria-hidden="true" />}</span><div className="min-w-0 flex-1"><div className="flex flex-wrap items-baseline gap-x-2"><h3 className="text-sm font-medium">{step.title}</h3><span className="text-xs text-muted-foreground">{step.done ? "Ready" : step.optional ? "Optional" : "To do"}</span></div><p className="mt-1 max-w-2xl text-sm leading-6 text-muted-foreground">{step.description}</p>{step.href && (!step.done || step.id === "team") && <Link href={step.href} className="mt-1 inline-flex min-h-10 items-center text-sm font-medium text-primary underline-offset-4 hover:underline">{step.action}</Link>}</div></li>)}</ol>
      <button type="button" onClick={() => setVisible(false)} className="mt-3 inline-flex min-h-10 items-center text-sm text-muted-foreground underline-offset-4 hover:text-foreground hover:underline">Skip for now</button>
    </div>}
    {!visible && <h2 id="getting-started-heading" className="sr-only">Getting started</h2>}
  </section>;
}
