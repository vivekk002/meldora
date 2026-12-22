"use client";

import Link from "next/link";
import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "../ui/button";
import { CreateWorkspaceDialog } from "./create-workspace-dialog";

export default function NoWorkspace({ template = false, needsAccess = false }: { template?: boolean; needsAccess?: boolean }) {
  const [open, setOpen] = useState(false);
  return <div className="flex h-full flex-col items-center justify-center gap-4 py-20 text-center">
    <h1 className="text-balance text-3xl font-semibold text-foreground">{template ? "Choose a home for your decision" : "No workspace yet"}</h1>
    <p className="max-w-md text-pretty text-sm leading-6 text-muted-foreground">{template ? "Create a workspace to edit this example in your own project." : "Create your own workspace, or ask an admin to invite you to theirs."}</p>
    {needsAccess && <p className="max-w-md text-sm text-muted-foreground">Your current project doesn’t allow you to create decisions. You can also <Link className="underline" href="/dashboard/projects">choose another project</Link> and reopen the template.</p>}
    <Button onClick={() => setOpen(true)}><Plus className="size-4" /> Create workspace</Button>
    <CreateWorkspaceDialog open={open} onOpenChange={setOpen} />
  </div>;
}
