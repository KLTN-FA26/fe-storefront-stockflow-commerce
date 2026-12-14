import { useQuery } from "@tanstack/react-query";

import { ApiError } from "@/lib/api/error";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { ORDERS_QUERY_ROOT } from "@/lib/api/query-keys";
import { retryTransient } from "@/lib/api/retry";

import { getMyCreditTotals, listMyCredits } from "./api";

/**
 * Dưới gốc đơn hàng: khách chọn giữ làm khoản trừ trên một đơn (hay mọi việc làm mới đơn) cũng làm mới khoản trừ.
 */
export const customerCreditKeys = {
  all: [...ORDERS_QUERY_ROOT, "customer-credits"] as const,
  totals: () => [...customerCreditKeys.all, "totals"] as const,
  list: (params: { page: number; size: number }) =>
    [...customerCreditKeys.all, "list", params] as const,
};

/** 404 (no customer profile behind the account, or a BE before P8): no credits, not an error to the customer. */
async function orNone<T>(read: Promise<T>): Promise<T | null> {
  try {
    return await read;
  } catch (error: unknown) {
    if (error instanceof ApiError && error.status === 404) return null;
    throw error;
  }
}

export function useMyCreditTotals(enabled = true) {
  return useQuery({
    queryKey: customerCreditKeys.totals(),
    queryFn: ({ signal }) => orNone(getMyCreditTotals(signal)),
    enabled,
    retry: retryTransient,
    ...QUERY_TIMES.list,
  });
}

export function useMyCredits(params: { page: number; size: number }, enabled = true) {
  return useQuery({
    queryKey: customerCreditKeys.list(params),
    queryFn: ({ signal }) => orNone(listMyCredits(params, signal)),
    enabled,
    retry: retryTransient,
    ...QUERY_TIMES.list,
  });
}
