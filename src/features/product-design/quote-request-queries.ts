import { skipToken, useQuery, type QueryClient } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";
import { retryTransient } from "@/lib/api/retry";
import { isPendingMergeAsk } from "@/lib/domain/quote-merge-ask";

import { listProjectQuoteRequests } from "./api";
import { projectKeys } from "./project-queries";
import type { ProjectQuoteRequest } from "./types";

// A project's quote requests (only a project asks a quote, BE PR #560), read where they are shown:
// the project page, a project's card, and the "Thêm vào yêu cầu báo giá của dự án" dialog of a design.

/**
 * What the cards of a list read with: every card asks once, and the ask and edit mutations re-read
 * the key themselves, so a list that is shown again within 5 minutes (a tab switch, a focus) costs
 * no request per card.
 */
export const CARD_QUOTE_REQUESTS = {
  staleTime: 5 * 60_000,
  refetchOnWindowFocus: false as const,
} as const;

/**
 * A project's requests, newest first, each with its `version`; a closed project's are readable too.
 * `projectId` null reads nothing (a design in no project, a draft that cannot be on one). The list
 * of projects reads them per card with `CARD_QUOTE_REQUESTS` (UI/UX 27/11, sf-11).
 */
export function useProjectQuoteRequests(
  projectId: string | null,
  options: { staleTime: number; refetchOnWindowFocus: false } | undefined = undefined,
) {
  return useQuery({
    queryKey: projectKeys.quoteRequests(projectId ?? ""),
    queryFn: projectId ? ({ signal }) => listProjectQuoteRequests(projectId, signal) : skipToken,
    retry: retryTransient,
    ...QUERY_TIMES.detail,
    ...options,
  });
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
 * Prefer a visible quote, then an open request or a quote being drafted, before terminal history.
 */
export function currentQuoteRequest(
  requests: readonly ProjectQuoteRequest[] | undefined,
): ProjectQuoteRequest | null {
  if (!requests?.length) return null;
  return (
    requests.find(
      (request) =>
        !!request.quoteId &&
        (request.closedOutcome === "QUOTED" || request.closedOutcome === "MERGED"),
    ) ??
    openQuoteRequest(requests) ??
    requests.find((request) => request.status === "OPEN" || request.closedOutcome === "QUOTED") ??
    requests[0] ??
    null
  );
}

/**
 * The request still open, which an added design joins instead of opening another. A merge ask
 * waiting for Sales is open too, but no design joins it from here (BE requestIsMergeAsk).
 */
export const openQuoteRequest = (
  requests: readonly ProjectQuoteRequest[] | undefined,
): ProjectQuoteRequest | null =>
  requests?.find((request) => request.status === "OPEN" && !isPendingMergeAsk(request)) ?? null;

/**
 * Open requests at each address, followed by answered quotes, then terminal history.
 */
export function visibleQuoteRequests(
  requests: readonly ProjectQuoteRequest[] | undefined,
): ProjectQuoteRequest[] {
  const open = requests?.filter((request) => request.status === "OPEN") ?? [];
  // The address's own requests first: the primary section is where designs are added.
  const ordered = [
    ...open.filter((request) => !isPendingMergeAsk(request)),
    ...open.filter(isPendingMergeAsk),
  ];
  const closed = (requests ?? []).filter((request) => request.status !== "OPEN");
  const answered = (request: ProjectQuoteRequest) =>
    request.closedOutcome === "QUOTED" || request.closedOutcome === "MERGED";
  return [
    ...ordered,
    ...closed.filter(answered),
    ...closed.filter((request) => !answered(request)),
  ];
}
