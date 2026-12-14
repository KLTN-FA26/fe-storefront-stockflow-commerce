import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { QUERY_TIMES } from "@/lib/api/query-client";

import { isApiError } from "./errors";
import { orderKeys } from "./queries";
import { getMyShortfallCards } from "./shortfall-api";

export const shortfallKeys = {
  ofOrder: (orderId: string) =>
    [...orderKeys.all, "shortfall-cards", orderId.toLowerCase()] as const,
};

const retryTransient = (failureCount: number, error: unknown) =>
  !(isApiError(error) && error.isClientError) && !(error instanceof z.ZodError) && failureCount < 2;

/** Thẻ giao thiếu của đơn — chỉ khi đơn có shipment "Đã giao, có ngoại lệ" (`enabled`). */
export function useMyShortfallCards(orderId: string, enabled: boolean) {
  return useQuery({
    queryKey: shortfallKeys.ofOrder(orderId),
    queryFn: ({ signal }) => getMyShortfallCards(orderId, signal),
    enabled,
    retry: retryTransient,
    ...QUERY_TIMES.detail,
  });
}
