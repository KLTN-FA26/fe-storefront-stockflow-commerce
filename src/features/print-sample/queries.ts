import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api/client";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { ORDERS_QUERY_ROOT } from "@/lib/api/query-keys";
import { retryTransient } from "@/lib/api/retry";

const orderDto = z.object({
  lines: z.array(z.object({ sku: z.string(), previewUrl: z.string().nullish() })).catch([]),
});
const contractDto = z.object({ freeSampleRounds: z.number().int().positive().nullish() });

const orderPath = (orderId: string) => `/orders/me/${encodeURIComponent(orderId)}`;

/**
 * The drawings of the approved designs of an order, by SKU code: what a printed sample is held against. A sample itself
 * carries no picture of its design, so it is read from the order; without it the page only offers less to compare.
 */
export function useOrderDesigns(orderId: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: [...ORDERS_QUERY_ROOT, "designs", orderId?.toLowerCase() ?? ""],
    queryFn: async ({ signal }): Promise<Record<string, string>> => {
      const { data } = await api.get<unknown>(orderPath(orderId ?? ""), { signal });
      return Object.fromEntries(
        orderDto
          .parse(data)
          .lines.flatMap(({ sku, previewUrl }) => (previewUrl ? [[sku, previewUrl]] : [])),
      );
    },
    enabled: Boolean(orderId) && enabled,
    retry: retryTransient,
    ...QUERY_TIMES.detail,
  });
}

/**
 * How many times the order's contract has a sample printed free of charge, the first one included (17 §4.3); undefined
 * while it is read, and for an order whose contract cannot be read: the page then names no number.
 */
export function useFreeSampleRounds(orderId: string | null | undefined, enabled: boolean) {
  return useQuery({
    queryKey: [...ORDERS_QUERY_ROOT, "free-samples", orderId?.toLowerCase() ?? ""],
    queryFn: async ({ signal }): Promise<number | null> => {
      const { data } = await api.get<unknown>(`${orderPath(orderId ?? "")}/contract`, { signal });
      return contractDto.parse(data).freeSampleRounds ?? null;
    },
    enabled: Boolean(orderId) && enabled,
    retry: retryTransient,
    ...QUERY_TIMES.detail,
  }).data;
}
