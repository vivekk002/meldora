import { Skeleton } from "@/components/ui/skeleton";

export default function ChatLoading() {
  return (
    <div
      role="status"
      aria-busy="true"
      aria-label="Loading chat"
      className="flex h-[calc(100dvh-6.25rem)] min-h-80 w-full max-w-7xl min-w-0 overflow-hidden rounded-xl border border-border bg-card sm:h-[calc(100dvh-7rem)]"
    >
      <div className="hidden w-60 shrink-0 flex-col border-r border-border sm:flex">
        <div className="border-b border-border p-4 space-y-2">
          <Skeleton className="h-4 w-28" />
          <Skeleton className="h-3 w-36" />
        </div>
        <div className="space-y-2 p-3">
          <Skeleton className="h-8 w-full rounded-md" />
          <Skeleton className="h-8 w-4/5 rounded-md" />
          <Skeleton className="mt-4 h-3 w-20" />
          <Skeleton className="h-8 w-full rounded-md" />
          <Skeleton className="h-8 w-5/6 rounded-md" />
        </div>
      </div>
      <div className="flex min-w-0 flex-1 flex-col">
        <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
          <div className="space-y-1.5">
            <Skeleton className="h-4 w-32" />
            <Skeleton className="h-3 w-52 max-w-full" />
          </div>
          <Skeleton className="h-5 w-14 rounded-full" />
        </div>
        <div className="flex-1 space-y-5 p-5">
          {[0, 1, 2, 3].map((i) => (
            <div key={i} className="flex items-start gap-3">
              <Skeleton className="size-8 shrink-0 rounded-full" />
              <div className="flex-1 space-y-2">
                <div className="flex items-center gap-2">
                  <Skeleton className="h-3.5 w-24" />
                  <Skeleton className="h-3 w-12" />
                </div>
                <Skeleton className={`h-4 ${i % 2 === 0 ? "w-2/3" : "w-1/2"}`} />
              </div>
            </div>
          ))}
        </div>
        <div className="border-t border-border p-3">
          <Skeleton className="h-10 w-full rounded-lg" />
        </div>
      </div>
    </div>
  );
}
