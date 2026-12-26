import { useQueries, type UseQueryResult } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";

import { ANSWERED } from "./components/quote-request-status";
import { isTurnedDown } from "./components/request-words";
import { useEveryProject } from "./project-queries";
import { projectQuoteRequestsQuery } from "./quote-request-queries";

import type { ProjectQuoteRequest } from "./types";

/** The ask and edit mutations re-read a project's requests themselves; nothing else opens one. */
const NOTHING_ASKED_STALE_TIME = 5 * 60_000;

/** Asked for and without a quote the customer can see: open, or answered by one we are still writing. */
export const isAsked = ({ status, closedOutcome, quoteId }: ProjectQuoteRequest) =>
  status === "OPEN" || (ANSWERED.has(closedOutcome ?? "") && !quoteId);

/** What was asked in all the projects, put together: the newest first, and which could not be read. */
function gather(reads: readonly UseQueryResult<ProjectQuoteRequest[]>[]) {
  const failed = reads.filter(({ isError, data }) => isError && !data);
  const all = reads
    .flatMap(({ data }) => data ?? [])
    .sort((a, b) => b.requestedAt.localeCompare(a.requestedAt));
  return {
    requests: all.filter(isAsked),
    turnedDown: all.filter(isTurnedDown),
    isPending: reads.some(({ isPending }) => isPending),
    isError: failed.length > 0,
    isFetching: failed.some(({ isFetching }) => isFetching),
    refetch: () => {
      for (const { refetch } of failed) void refetch();
    },
  };
}

/**
 * The quote requests of all the customer's projects that still have no quote, and those we closed without one. The BE
 * gives a customer the requests of one project at a time, so every project with a design is read. One that waits is read
 * again as often as the quotes beside it, or its quote would stand there twice; the others seldom.
 */
export function useAskedRequests(enabled: boolean) {
  const projects = useEveryProject(enabled);
  const asked = useQueries({
    queries: (projects.data ?? [])
      .filter(({ designCount }) => designCount > 0)
      .map(({ id }) => ({
        ...projectQuoteRequestsQuery(id),
        staleTime: (query: { state: { data?: ProjectQuoteRequest[] | undefined } }) =>
          query.state.data?.some(isAsked) ? QUERY_TIMES.list.staleTime : NOTHING_ASKED_STALE_TIME,
        refetchOnWindowFocus: (query: { state: { data?: ProjectQuoteRequest[] | undefined } }) =>
          query.state.data?.some(isAsked) ?? false,
      })),
    combine: gather,
  });
  const unlisted = projects.isError && !projects.data;
  return {
    requests: asked.requests,
    turnedDown: asked.turnedDown,
    isPending: enabled && (projects.isPending || asked.isPending),
    isError: unlisted || asked.isError,
    isFetching: unlisted ? projects.isFetching : asked.isFetching,
    refetch: () => (unlisted ? void projects.refetch() : asked.refetch()),
  };
}
