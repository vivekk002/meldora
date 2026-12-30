"use client";

import Link from "next/link";
import { useEffect, useState } from "react";
import { AlertCircle, RotateCcw } from "lucide-react";
import { BrandLogo } from "@/components/brand/brand-logo";
import { Button } from "@/components/ui/button";

const DEFAULT_STEPS = [
  "Verifying your session…",
  "Loading your workspace…",
  "Almost ready…",
];

type AuthLoadingScreenProps = {
  title?: string;
  steps?: string[];
  error?: string;
  onRetry?: () => void;
};

export function AuthLoadingScreen({
  title = "Opening your account",
  steps = DEFAULT_STEPS,
  error,
  onRetry,
}: AuthLoadingScreenProps) {
  const [stepIndex, setStepIndex] = useState(0);

  useEffect(() => {
    if (error || steps.length <= 1) return;
    const timer = setInterval(() => {
      setStepIndex((current) => Math.min(current + 1, steps.length - 1));
    }, 1800);
    return () => clearInterval(timer);
  }, [error, steps.length]);

  const currentStep = steps[Math.min(stepIndex, steps.length - 1)] ?? "";

  return (
    <main className="relative flex min-h-dvh w-full items-center justify-center overflow-hidden bg-background px-6 py-12 text-foreground">
      {/* Subtle ambient paper & forest backdrop */}
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(circle_at_50%_40%,var(--accent)_0%,transparent_62%)] opacity-70 dark:opacity-45"
      />
      <div
        aria-hidden="true"
        className="pointer-events-none absolute inset-0 bg-[radial-gradient(var(--border)_1px,transparent_1px)] [background-size:24px_24px] [mask-image:radial-gradient(ellipse_55%_55%_at_50%_50%,#000_35%,transparent_100%)] opacity-60"
      />

      <section
        className="relative flex w-full max-w-sm flex-col items-center rounded-2xl border border-border bg-card/95 px-7 py-9 text-center shadow-sm backdrop-blur-sm"
        aria-busy={!error}
      >
        {error ? (
          <>
            <div className="mb-5 grid size-14 place-items-center rounded-2xl border border-destructive/25 bg-destructive/10 text-destructive">
              <AlertCircle className="size-6" aria-hidden="true" />
            </div>
            <h1 className="text-lg font-semibold tracking-tight text-foreground">
              Couldn&apos;t open your account
            </h1>
            <p role="alert" className="mt-2 text-sm leading-6 text-muted-foreground">
              {error}
            </p>
            <div className="mt-6 flex w-full flex-col gap-2.5 sm:flex-row">
              {onRetry && (
                <Button type="button" className="flex-1 gap-2" onClick={onRetry}>
                  <RotateCcw className="size-4" aria-hidden="true" />
                  Try again
                </Button>
              )}
              <Button asChild variant="outline" className="flex-1">
                <Link href="/login">Back to sign in</Link>
              </Button>
            </div>
          </>
        ) : (
          <>
            {/* Animated orbital ring around the Meldora mark */}
            <div className="relative mb-6 grid size-24 place-items-center">
              <span
                aria-hidden="true"
                className="absolute inset-0 rounded-full bg-primary/10 motion-safe:animate-pulse"
              />
              <svg
                aria-hidden="true"
                viewBox="0 0 96 96"
                className="absolute inset-0 size-full text-primary motion-safe:animate-spin [animation-duration:1.4s]"
              >
                <circle
                  cx="48"
                  cy="48"
                  r="43"
                  fill="none"
                  stroke="currentColor"
                  strokeOpacity="0.16"
                  strokeWidth="3"
                />
                <path
                  d="M48 5 A43 43 0 0 1 91 48"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="3"
                  strokeLinecap="round"
                />
              </svg>
              <div className="relative grid size-14 place-items-center rounded-2xl border border-border/80 bg-card shadow-xs">
                <BrandLogo markOnly priority size="compact" />
              </div>
            </div>

            <h1 className="text-lg font-semibold tracking-tight text-foreground">
              {title}
            </h1>
            <p
              role="status"
              aria-live="polite"
              className="mt-1.5 min-h-5 text-sm text-muted-foreground transition-opacity duration-300"
            >
              {currentStep}
            </p>

            {/* Smooth indeterminate progress bar */}
            <div
              aria-hidden="true"
              className="mt-6 h-1.5 w-full overflow-hidden rounded-full bg-muted"
            >
              <div className="animate-meldora-progress h-full w-2/5 rounded-full bg-primary" />
            </div>

            <p className="mt-5 text-xs text-muted-foreground">
              Meldora · Engineering Workspace
            </p>
          </>
        )}
      </section>
    </main>
  );
}
