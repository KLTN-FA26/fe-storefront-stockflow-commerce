import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { PRINT_SAMPLE_CONFIG } from "@/constants/print-samples";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { retryTransient } from "@/lib/api/retry";

import {
  getMyPrintSampleRound,
  getSampleMediaLink,
  listAwaitingPrintSamples,
  listMyPrintSamples,
} from "./api";
import type { PrintSamplesParams } from "./types";

export const printSampleKeys = {
  all: ["print-samples"] as const,
  lists: () => [...printSampleKeys.all, "list"] as const,
  list: (params: PrintSamplesParams) => [...printSampleKeys.lists(), params] as const,
  awaiting: () => [...printSampleKeys.all, "awaiting"] as const,
  round: (roundId: string) => [...printSampleKeys.all, "round", roundId.toLowerCase()] as const,
  /** Outside `all` on purpose: answering a round does not change a photo's link. */
  mediaLink: (roundId: string, mediaId: string) =>
    ["print-sample-media", roundId, mediaId] as const,
};

export function useMyPrintSamples(params: PrintSamplesParams) {
  return useQuery({
    queryKey: printSampleKeys.list(params),
    queryFn: ({ signal }) => listMyPrintSamples(params, signal),
    placeholderData: keepPreviousData,
    retry: retryTransient,
    ...QUERY_TIMES.list,
  });
}

/** The round the e-mail, the bell or the chat card opened (`?round=`), whichever page of the list it is on. */
export function useMyPrintSampleRound(roundId: string | null) {
  return useQuery({
    queryKey: printSampleKeys.round(roundId ?? ""),
    queryFn: ({ signal }) => getMyPrintSampleRound(roundId ?? "", signal),
    enabled: Boolean(roundId),
    retry: retryTransient,
    ...QUERY_TIMES.detail,
  });
}

/** The production orders waiting for the customer's answer: the navigation's badge. */
export function useAwaitingPrintSamples(enabled = true) {
  return useQuery({
    queryKey: printSampleKeys.awaiting(),
    queryFn: ({ signal }) => listAwaitingPrintSamples(signal),
    enabled,
    retry: retryTransient,
    ...QUERY_TIMES.list,
  });
}

/** A photo's or video's short-lived link, asked for only when it is about to be shown. */
export function useSampleMediaLink(roundId: string, mediaId: string, enabled = true) {
  return useQuery({
    queryKey: printSampleKeys.mediaLink(roundId, mediaId),
    queryFn: ({ signal }) => getSampleMediaLink(roundId, mediaId, signal),
    enabled,
    retry: retryTransient,
    staleTime: PRINT_SAMPLE_CONFIG.linkStaleMs,
    gcTime: QUERY_TIMES.list.gcTime,
    refetchOnWindowFocus: false,
  });
}
