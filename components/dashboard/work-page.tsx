import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function WorkPage({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("flex w-full max-w-7xl min-w-0 flex-col gap-5 lg:gap-6", className)}>{children}</div>;
}

export function WorkPageHeader({ title, description, context, actions }: { title: string; description: string; context?: string; actions?: ReactNode }) {
  return <header className="flex flex-col gap-4 border-b border-border pb-5 sm:flex-row sm:items-end sm:justify-between">
    <div className="min-w-0">
      {context && <p className="break-words text-xs font-medium text-muted-foreground">{context}</p>}
      <h1 className="mt-2 break-words text-balance text-2xl font-semibold tracking-tight text-foreground sm:text-3xl">{title}</h1>
      <p className="mt-1.5 max-w-2xl text-pretty text-sm leading-6 text-muted-foreground">{description}</p>
    </div>
    {actions && <div className="flex flex-wrap items-center gap-2 sm:shrink-0">{actions}</div>}
  </header>;
}

export function WorkPagination({ previousDisabled, nextDisabled, onPrevious, onNext }: { previousDisabled: boolean; nextDisabled: boolean; onPrevious: () => void; onNext: () => void }) {
  if (previousDisabled && nextDisabled) return null;
  return <nav aria-label="Page navigation" className="flex flex-wrap gap-2">
    <Button type="button" variant="outline" size="sm" disabled={previousDisabled} onClick={onPrevious}>Previous</Button>
    <Button type="button" variant="outline" size="sm" disabled={nextDisabled} onClick={onNext}>Next</Button>
  </nav>;
}
