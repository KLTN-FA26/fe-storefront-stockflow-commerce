"use client";

import { QuoteRequestScreen } from "@/features/product-design/components/quote-request-screen";
import { QuoteRequestProgress } from "@/features/quote-request-progress/components/quote-request-progress";

/** A request for a quote, with how far it is; the feature that reads its steps is another one. */
export function RequestPage(request: { projectId: string; requestId: string }) {
  return (
    <QuoteRequestScreen
      {...request}
      renderProgress={({ id, requestedAt }) => (
        <QuoteRequestProgress requestId={id} sentAt={requestedAt} />
      )}
    />
  );
}
