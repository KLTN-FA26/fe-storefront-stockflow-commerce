"use client";

import { usePrintFacts } from "../queries";
import { PrintComparisonView } from "./print-comparison-view";
import { PrintMatrixView } from "./print-tables-view";
import { ProductTypeFactsView } from "./product-facts-view";

// The print blocks reading the configuration from the browser: where the server could not (`server-first.tsx`).

function useFacts() {
  const { data, isPending, refetch } = usePrintFacts();
  return { facts: data, isPending, onRetry: () => void refetch() };
}

export function PrintComparisonLive() {
  return <PrintComparisonView {...useFacts()} />;
}

export function PrintMatrixLive() {
  return <PrintMatrixView {...useFacts()} />;
}

export function ProductTypeFactsLive({ code }: { code: string }) {
  const { facts, isPending } = useFacts();
  return <ProductTypeFactsView facts={facts} isPending={isPending} code={code} />;
}
