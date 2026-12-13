"use client";

import { useState } from "react";
import { Plus } from "lucide-react";
import { Button } from "../ui/button";
import { CreateWorkspaceDialog } from "./create-workspace-dialog";

export default function NoWorkspace() {
  const [open, setOpen] = useState(false);
  return <div className="flex h-full flex-col items-center justify-center gap-4 py-20">
    <h1 className="text-2xl font-bold text-primary">No workspace yet</h1>
    <p className="max-w-md text-center text-muted-foreground">Create your own workspace, or ask an admin to invite you to theirs.</p>
    <Button onClick={() => setOpen(true)}><Plus className="h-4 w-4" /> Create workspace</Button>
    <CreateWorkspaceDialog open={open} onOpenChange={setOpen} />
  </div>;
}
