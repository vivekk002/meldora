import Link from "next/link";

export default function DashboardNotFound() {
  return <div className="mx-auto max-w-xl rounded-lg border border-border bg-card p-6">
    <h1 className="text-xl font-semibold">This item is unavailable</h1>
    <p className="mt-2 text-sm leading-6 text-muted-foreground">It may have been removed, the link may be incorrect, or you may no longer have access. Check the link or ask a workspace admin for access.</p>
    <Link href="/dashboard" className="mt-4 inline-block text-sm font-medium text-primary underline underline-offset-4">Your workspaces</Link>
  </div>;
}
