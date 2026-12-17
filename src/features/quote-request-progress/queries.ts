import { useQuery } from "@tanstack/react-query";

import { ApiError } from "@/lib/api/error";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { retryTransient } from "@/lib/api/retry";

import { getQuoteRequestProgress } from "./api";
import { isValidQuoteRequestId } from "./schemas";
import type { QuoteRequestProgress } from "./types";

export const quoteRequestProgressKeys = {
  all: ["quote-request-progress"] as const,
  detail: (requestId: string) =>
    [...quoteRequestProgressKeys.all, requestId.toLowerCase()] as const,
};

/** 404: the BE does not know the request as this customer's; nothing to show, not an error. */
async function orNone(read: Promise<QuoteRequestProgress>): Promise<QuoteRequestProgress | null> {
  try {
    return await read;
  } catch (error: unknown) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/**
 * The request's progress. Read like tracking (short staleTime, refetched on focus): Sales and the
 * coordinator move it while the page is open.
 */
export function useQuoteRequestProgress(requestId: string, enabled = true) {
  return useQuery({
    queryKey: quoteRequestProgressKeys.detail(requestId),
    queryFn: ({ signal }) => orNone(getQuoteRequestProgress(requestId, signal)),
    enabled: enabled && isValidQuoteRequestId(requestId),
    retry: retryTransient,
    ...QUERY_TIMES.tracking,
  });
}
