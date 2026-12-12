import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query";
import { z } from "zod";

import { toast } from "@/components/shared/Toast";
import { QUERY_TIMES } from "@/lib/api/query-client";
import type { ApiError } from "@/lib/api/error";
import { SHORTFALL_TEXT, type CustomerShortfallCard } from "@/lib/domain/shortfall-card";

import { isApiError } from "./errors";
import { orderKeys } from "./queries";
import { chooseMyShortfall, getMyShortfallCards, type ChooseShortfallInput } from "./shortfall-api";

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

/**
 * Khách chọn hướng: thẻ sang "Chờ Sale thực hiện". Thành công hay lỗi đều tải lại thẻ và đơn (409 = thẻ đã đổi). Lỗi do
 * nơi gọi hiện ngay trên thẻ, không toast.
 */
export function useChooseMyShortfall() {
  const queryClient = useQueryClient();
  return useMutation<CustomerShortfallCard, ApiError, ChooseShortfallInput>({
    mutationFn: chooseMyShortfall,
    onSuccess: () => toast.success(SHORTFALL_TEXT.sent, SHORTFALL_TEXT.awaitingSales),
    onSettled: (_data, _error, { orderId }) => {
      void queryClient.invalidateQueries({ queryKey: shortfallKeys.ofOrder(orderId) });
      void queryClient.invalidateQueries({ queryKey: orderKeys.detail(orderId) });
      void queryClient.invalidateQueries({ queryKey: orderKeys.deliverySchedule(orderId) });
    },
  });
}
