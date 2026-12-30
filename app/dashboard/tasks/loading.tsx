import { Skeleton } from "@/components/ui/skeleton";

export default function TasksLoading() {
  return (
    <div role="status" aria-busy="true" aria-label="Loading tasks" className="flex w-full max-w-7xl min-w-0 flex-col gap-4">
      <div className="flex flex-col gap-3 border-b border-border pb-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="space-y-2">
          <Skeleton className="h-3.5 w-32" />
          <Skeleton className="h-7 w-28" />
          <Skeleton className="h-4 w-56" />
        </div>
        <Skeleton className="h-9 w-28 shrink-0" />
      </div>

      {/* Status tabs */}
      <div className="flex gap-2">
        <Skeleton className="h-8 w-16 rounded-full" />
        <Skeleton className="h-8 w-16 rounded-full" />
        <Skeleton className="h-8 w-24 rounded-full" />
        <Skeleton className="h-8 w-20 rounded-full" />
        <Skeleton className="h-8 w-24 rounded-full" />
      </div>

      {/* Filter bar */}
      <Skeleton className="h-12 w-full rounded-xl" />

      {/* Task rows */}
      <div className="overflow-hidden rounded-xl border border-border bg-card">
        {Array.from({ length: 7 }).map((_, index) => (
          <div key={index} className="flex items-center gap-3 border-b border-border/80 px-4 py-3 last:border-b-0">
            <Skeleton className="size-5 rounded-full shrink-0" />
            <div className="min-w-0 flex-1 space-y-1.5">
              <Skeleton className="h-4 w-2/3" />
              <Skeleton className="h-3 w-1/3" />
            </div>
            <Skeleton className="hidden h-4 w-16 md:block" />
            <Skeleton className="hidden h-5 w-24 rounded-full md:block" />
          </div>
        ))}
      </div>
    </div>
  );
}
