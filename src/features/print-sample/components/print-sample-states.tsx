"use client";

import { Images, RefreshCw } from "lucide-react";

import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { describePrintSampleError } from "@/lib/print-samples";

import { Alert, EmptyState, Skeleton } from "@/components/shared";
import { Button } from "@/components/ui/button";

export function PrintSampleListSkeleton() {
  return (
    <div role="status" aria-label={L.listLabel} className="space-y-3">
      {[0, 1, 2].map((i) => (
        <Skeleton key={i} className="h-28 w-full rounded-[var(--r-lg)]" />
      ))}
    </div>
  );
}

export function NoPrintSamplesYet() {
  return (
    <EmptyState
      icon={<Images aria-hidden className="size-6" />}
      title={L.emptyTitle}
      description={L.emptyBody}
    />
  );
}

/** A query failed with nothing on screen: the refusal in the customer's words, and a retry. */
export function PrintSampleLoadError({
  error,
  onRetry,
  retrying,
}: {
  error: unknown;
  onRetry: () => void;
  retrying: boolean;
}) {
  return (
    <div className="space-y-3">
      <Alert tone="danger" title={L.loadError}>
        {describePrintSampleError(error)}
      </Alert>
      <Button
        type="button"
        variant="outline"
        className="min-h-11 rounded-[var(--r-md)] px-4"
        onClick={onRetry}
        disabled={retrying}
      >
        <RefreshCw aria-hidden className="mr-2 size-4" />
        {L.retry}
      </Button>
    </div>
  );
}
