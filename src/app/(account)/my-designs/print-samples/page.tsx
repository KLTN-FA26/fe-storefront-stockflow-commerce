import { Suspense } from "react";

import { PRINT_SAMPLE_LABELS } from "@/constants/print-samples";
import { PrintSampleListSkeleton, PrintSamplesScreen } from "@/features/print-sample";

import type { Metadata } from "next";

export const metadata: Metadata = { title: PRINT_SAMPLE_LABELS.pageTitle };

export default function PrintSamplesPage() {
  return (
    // nuqs reads search params: Suspense keeps the rest of the route static.
    <Suspense fallback={<PrintSampleListSkeleton />}>
      <PrintSamplesScreen />
    </Suspense>
  );
}
