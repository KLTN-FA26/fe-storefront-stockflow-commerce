import { useQuery, useQueryClient } from "@tanstack/react-query";

import { getAddressPlace, getAddressSuggestions } from "./api";
import { ADDRESS_SUGGESTION_RULES } from "./schemas";

export { customerAddressKeys, useAddressBook } from "@/hooks/use-address-book";

// ── Address suggestions (kltn-docs 18 BR-13) ──
export const addressGeoKeys = {
  all: ["address-geo"] as const,
  suggestions: (q: string) => [...addressGeoKeys.all, "suggestions", q] as const,
  place: (placeId: string) => [...addressGeoKeys.all, "place", placeId] as const,
};

// The answers depend only on the typed text: a short cache saves Goong quota on a retyped text.
const GEO_TIMES = { staleTime: 60_000, gcTime: 5 * 60_000, refetchOnWindowFocus: false } as const;

/**
 * Suggestions for the (already debounced) text. Asked from 3 characters only (BR-13); never retried and
 * never surfaced as an error: a failure leaves the field a plain text input. Changing `q` cancels the
 * request in flight (the signal reaches axios), and only the current text's answer is returned.
 */
export function useAddressSuggestions(q: string, enabled = true) {
  const text = q.trim();
  return useQuery({
    queryKey: addressGeoKeys.suggestions(text),
    queryFn: ({ signal }) => getAddressSuggestions(text, signal),
    enabled: enabled && text.length >= ADDRESS_SUGGESTION_RULES.minChars,
    retry: false,
    ...GEO_TIMES,
  });
}

/** Fetches a picked suggestion's place through the query cache; null on 204 or on any failure. */
export function useAddressPlaceLookup() {
  const queryClient = useQueryClient();
  return (placeId: string) =>
    queryClient
      .fetchQuery({
        queryKey: addressGeoKeys.place(placeId),
        queryFn: ({ signal }) => getAddressPlace(placeId, signal),
        retry: false,
        ...GEO_TIMES,
      })
      .catch(() => null);
}
