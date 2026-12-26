import { queryOptions, skipToken, useQuery, type QueryClient } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";
import { retryTransient } from "@/lib/api/retry";
import { isPendingMergeAsk } from "@/lib/domain/quote-merge-ask";

import { listProjectQuoteRequests } from "./api";
import { projectKeys } from "./project-queries";
import type { ProjectQuoteRequest } from "./types";

// A project's quote requests (only a project asks a quote, BE PR #560), read where they are shown: a request's own page,
// the list of quotes, the project page, and the "Xin báo giá" dialog of a design.

/**
 * What a request's own page reads with: Sales move it while the page is open, as they do its progress. Always read when
 * the page opens: a list read a moment before may not have the request yet, asked for on another device.
 */
export const FRESH_QUOTE_REQUESTS = {
  staleTime: QUERY_TIMES.tracking.staleTime,
  refetchOnWindowFocus: true,
  refetchOnMount: "always",
} as const;

export const projectQuoteRequestsQuery = (projectId: string | null) =>
  queryOptions({
    queryKey: projectKeys.quoteRequests(projectId ?? ""),
    queryFn: projectId ? ({ signal }) => listProjectQuoteRequests(projectId, signal) : skipToken,
    retry: retryTransient,
    ...QUERY_TIMES.detail,
  });

/**
 * A project's requests, newest first, each with its `version`; a closed project's are readable too.
 * `projectId` null reads nothing (a design in no project, a draft that cannot be on one).
 */
export function useProjectQuoteRequests(
  projectId: string | null,
  options: typeof FRESH_QUOTE_REQUESTS | undefined = undefined,
) {
  return useQuery({ ...projectQuoteRequestsQuery(projectId), ...options });
}

/**
 * Reads a project's requests now, whatever the cache holds, into the cache every observer reads;
 * rejects when the read fails (no retry), so the caller can say so and offer another try.
 */
export const fetchProjectQuoteRequests = (client: QueryClient, projectId: string) =>
  client.fetchQuery({
    queryKey: projectKeys.quoteRequests(projectId),
    queryFn: ({ signal }) => listProjectQuoteRequests(projectId, signal),
    staleTime: 0,
  });

/**
 * The request still open, which an added design joins instead of opening another. A merge ask
 * waiting for Sales is open too, but no design joins it from here (BE requestIsMergeAsk).
 */
export const openQuoteRequest = (
  requests: readonly ProjectQuoteRequest[] | undefined,
): ProjectQuoteRequest | null =>
  requests?.find((request) => request.status === "OPEN" && !isPendingMergeAsk(request)) ?? null;
