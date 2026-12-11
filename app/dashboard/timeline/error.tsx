"use client";

import { Button } from "@/components/ui/button";

export default function TimelineError({ reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return <div className="mx-auto max-w-5xl py-8" role="alert">
    <h1 className="text-2xl font-semibold">Couldn’t load the timeline</h1>
    <p className="mt-2 text-sm text-muted-foreground">Check your connection and try again.</p>
    <Button className="mt-5" variant="outline" onClick={reset}>Try again</Button>
  </div>;
}
