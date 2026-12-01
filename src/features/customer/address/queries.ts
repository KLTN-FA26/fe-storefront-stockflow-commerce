import { useQuery, useQueryClient } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";

import { getAddressPlace, getAddressSuggestions, getMyCustomerId, listAddresses } from "./api";
import { ADDRESS_SUGGESTION_RULES } from "./schemas";

export const customerAddressKeys = {
  all: ["customer-addresses"] as const,
  lists: () => [...customerAddressKeys.all, "list"] as const,
  list: (customerId: string) => [...customerAddressKeys.lists(), customerId] as const,
  // Outside `all` so address mutations do not re-fetch /customers/me.
  customerId: () => ["customer-address-owner"] as const,
};

/**
 * Address book of the signed-in customer. The BE route needs the customer UUID, so it is
 * resolved once from GET /customers/me and cached (it never changes for a session).
 */
export function useAddressBook() {
  const owner = useQuery({
    queryKey: customerAddressKeys.customerId(),
    queryFn: ({ signal }) => getMyCustomerId(signal),
    ...QUERY_TIMES.master,
  });
  const customerId = owner.data;

  const addresses = useQuery({
    queryKey: customerAddressKeys.list(customerId ?? ""),
    queryFn: ({ signal }) => listAddresses(customerId!, signal),
    enabled: !!customerId,
    ...QUERY_TIMES.list,
  });

  const error = owner.error ?? addresses.error;

  return {
    customerId,
    addresses: addresses.data,
    isLoading: owner.isLoading || addresses.isLoading,
    isFetching: owner.isFetching || addresses.isFetching,
    error,
    refetch: () => (owner.error ? owner.refetch() : addresses.refetch()),
  };
}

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
