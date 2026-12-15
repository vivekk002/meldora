import type { ReactNode } from "react";
import { Button } from "@/components/ui/button";
import { cn } from "@/lib/utils";

export function WorkPage({ children, className }: { children: ReactNode; className?: string }) {
  return <div className={cn("mx-auto flex w-full max-w-6xl min-w-0 flex-col gap-6", className)}>{children}</div>;
}

export function WorkPageHeader({ title, description, context, actions }: { title: string; description: string; context?: string; actions?: ReactNode }) {
  return <header className="flex flex-wrap items-end justify-between gap-4 border-b border-border pb-6">
    <div className="min-w-0">
      {context && <p className="break-words text-sm text-muted-foreground">{context}</p>}
      <h1 className="mt-1 text-balance text-3xl font-semibold text-foreground">{title}</h1>
      <p className="mt-2 max-w-2xl text-pretty text-sm leading-6 text-muted-foreground">{description}</p>
    </div>
    {actions && <div className="flex flex-wrap gap-2">{actions}</div>}
  </header>;
}

export function WorkPagination({ previousDisabled, nextDisabled, onPrevious, onNext }: { previousDisabled: boolean; nextDisabled: boolean; onPrevious: () => void; onNext: () => void }) {
  if (previousDisabled && nextDisabled) return null;
  return <nav aria-label="Page navigation" className="flex flex-wrap gap-2">
    <Button type="button" variant="outline" size="sm" disabled={previousDisabled} onClick={onPrevious}>Previous</Button>
    <Button type="button" variant="outline" size="sm" disabled={nextDisabled} onClick={onNext}>Next</Button>
  </nav>;
}
