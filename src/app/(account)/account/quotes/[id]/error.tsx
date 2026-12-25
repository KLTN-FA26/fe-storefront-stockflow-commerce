"use client";

import { QuoteDetailError } from "@/features/quote/components/quote-states";

export default function QuotePageError({ error, retry }: { error: Error; retry: () => void }) {
  return <QuoteDetailError error={error} onRetry={retry} retrying={false} />;
}
