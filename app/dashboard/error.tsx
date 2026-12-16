"use client";

import Link from "next/link";
import { Button } from "@/components/ui/button";

export default function DashboardError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <div className="mx-auto max-w-xl rounded-lg border border-border bg-card p-6" role="alert">
    <h1 className="text-xl font-semibold">Couldn&apos;t load this page</h1>
    <p className="mt-2 text-sm leading-6 text-muted-foreground">Check your connection and try again. If the problem continues, return to your workspaces.</p>
    <div className="mt-4 flex flex-wrap gap-3"><Button type="button" onClick={reset}>Try again</Button><Button asChild variant="outline"><Link href="/dashboard">Your workspaces</Link></Button></div>
  </div>;
}
