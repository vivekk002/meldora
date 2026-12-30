import { Skeleton } from "@/components/ui/skeleton";

export default function ProjectGitHubLoading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading project GitHub" className="flex w-full max-w-7xl min-w-0 flex-col gap-4">
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-36" />
          <Skeleton className="h-7 w-28" />
          <Skeleton className="h-4 w-72 max-w-full" />
        </div>
        <Skeleton className="h-9 w-32 shrink-0" />
      </div>
      <div className="flex gap-2">
        <Skeleton className="h-8 w-36 rounded-full" />
      </div>
      <div className="flex gap-2 border-b border-border pb-2.5">
        <Skeleton className="h-8 w-28 rounded-full" />
        <Skeleton className="h-8 w-20 rounded-full" />
        <Skeleton className="h-8 w-28 rounded-full" />
      </div>
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        {Array.from({ length: 5 }).map((_, index) => (
          <div key={index} className="space-y-2 border-b border-border/80 px-4 py-3 last:border-b-0">
            <Skeleton className="h-3.5 w-36" />
            <Skeleton className="h-4 w-2/3" />
          </div>
        ))}
      </div>
    </div>
  );
}
