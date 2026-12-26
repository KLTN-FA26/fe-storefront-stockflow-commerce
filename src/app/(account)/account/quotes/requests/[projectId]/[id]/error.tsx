"use client";

import { RequestReadError } from "@/features/product-design/components/request-states";

export default function QuoteRequestPageError({
  error,
  retry,
}: {
  error: Error;
  retry: () => void;
}) {
  return <RequestReadError error={error} onRetry={retry} retrying={false} />;
}
