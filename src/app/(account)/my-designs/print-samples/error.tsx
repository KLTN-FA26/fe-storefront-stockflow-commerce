"use client";

import { OrderListFrame } from "@/components/storefront/desk/order-list-frame";
import { PRINT_SAMPLE_LABELS } from "@/constants/print-samples";
import { PrintSampleLoadError } from "@/features/print-sample";

export default function PrintSamplesError({ error, retry }: { error: Error; retry: () => void }) {
  return (
    <OrderListFrame title={PRINT_SAMPLE_LABELS.navLabel}>
      <PrintSampleLoadError error={error} onRetry={retry} retrying={false} />
    </OrderListFrame>
  );
}
