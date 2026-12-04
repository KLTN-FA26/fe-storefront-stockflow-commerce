import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";
import { QUERY_TIMES } from "@/lib/api/query-client";

import { withSignal } from "./api-request";

/** As much of `GET /catalog/variants/{slug}/gallery` as a card needs: the lead image. */
const galleryDtoSchema = z.object({ images: z.array(z.object({ url: z.string().min(1) })) });

/**
 * The lead image of the variant a design is drawn on - the variant's own, else its product's (13 BR-18) - shown on a
 * design that has no preview yet (one is made only when it is sent for review). Null when the variant is no longer on
 * the storefront (404) or has no image.
 */
export async function getVariantLeadImage(slug: string, signal?: AbortSignal) {
  try {
    const { data } = await api.get<unknown>(
      `/catalog/variants/${encodeURIComponent(slug)}/gallery`,
      withSignal(signal),
    );
    return galleryDtoSchema.parse(data).images[0]?.url ?? null;
  } catch (error: unknown) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

/** The variant's lead image, read once per variant and kept like master data; off without a slug. */
export function useVariantLeadImage(slug: string | null) {
  return useQuery({
    queryKey: ["designs", "variant-image", slug] as const,
    queryFn: ({ signal }) => getVariantLeadImage(slug ?? "", signal),
    enabled: slug !== null,
    retry: false,
    staleTime: QUERY_TIMES.master.staleTime,
    gcTime: QUERY_TIMES.master.gcTime,
  });
}
