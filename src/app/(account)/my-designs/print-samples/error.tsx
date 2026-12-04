"use client";

import Link from "next/link";

import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { STORE_ROUTES } from "@/constants";
import { describePrintSampleError } from "@/lib/print-samples";
import { Alert } from "@/components/shared";
import { Button } from "@/components/ui/button";

export default function PrintSamplesError({ error, reset }: { error: Error; reset: () => void }) {
  return (
    <div className="space-y-6">
      <Alert tone="danger" title={L.loadError}>
        {describePrintSampleError(error)}
      </Alert>
      <div className="flex flex-wrap gap-3">
        <Button asChild variant="outline" className="min-h-11 rounded-[var(--r-md)] px-4">
          <Link href={STORE_ROUTES.account.home}>{L.backToAccount}</Link>
        </Button>
        <Button className="min-h-11 rounded-[var(--r-md)] px-4" onClick={() => reset()}>
          {L.retry}
        </Button>
      </div>
    </div>
  );
}
