import { useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";
import { retryTransient } from "@/lib/api/retry";
import { normalizeSku } from "@/lib/catalog/schemas";

import { getPlateKeep } from "./api";

export const customerSkuKeys = {
  all: ["customer-skus"] as const,
  plateKeep: (sku: string) => [...customerSkuKeys.all, "plate-keep", normalizeSku(sku)] as const,
};

/**
 * Until when the plates of one of the customer's SKUs are kept; null when there is no day. Cached per
 * SKU for long (a keep date moves with a print run, not by the minute), so the same SKU on the order
 * and its quote is read once.
 */
export function usePlateKeep(sku: string | null | undefined, enabled = true) {
  const code = sku?.trim() ?? "";
  return useQuery({
    queryKey: customerSkuKeys.plateKeep(code),
    queryFn: ({ signal }) => getPlateKeep(normalizeSku(code), signal),
    enabled: enabled && code.length > 0,
    retry: retryTransient,
    ...QUERY_TIMES.master,
  });
}
