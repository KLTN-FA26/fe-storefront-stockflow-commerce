import { queryOptions, skipToken, useQuery } from "@tanstack/react-query";

import { getImageAnalysis } from "./api";
import { designKeys } from "./queries";

/**
 * The BE's colour reading of a placed image (`GET …/assets/{assetId}/analysis`): an image never changes, so it is read
 * once and kept. No retry: the studio goes on without it, and the server reads
 * the image again at submission.
 */
export function imageAnalysisQuery(designId: string, assetId: string) {
  return queryOptions({
    queryKey: designKeys.imageAnalysis(designId, assetId),
    // No abort signal on purpose: a query that took the signal is cancelled once nothing observes it, and the image's
    // options close as soon as it is undone - the reading must still land for a redo to fill the image in.
    queryFn: () => getImageAnalysis(designId, assetId),
    staleTime: Infinity,
    retry: false,
  });
}

/** The reading the image's bar shows; no request without an asset. */
export function useImageAnalysis(designId: string, assetId: string | undefined) {
  const query = imageAnalysisQuery(designId, assetId ?? "");
  return useQuery({ ...query, queryFn: assetId ? (query.queryFn ?? skipToken) : skipToken });
}
