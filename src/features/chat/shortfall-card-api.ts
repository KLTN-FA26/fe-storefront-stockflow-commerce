/**
 * Thẻ "Giao thiếu N thùng" trong chat (16 §4.6 bước 22a, 17 §4.16 bước 72): khách chọn hướng ngay trên thẻ —
 * `POST /orders/me/{orderId}/shortfall-cards/{cardId}/choice` `{ choice, version }` (hợp đồng API P7 §C), cùng lệnh
 * với trang đơn. Thành công hay lỗi đều tải lại hội thoại (thẻ cập nhật tại chỗ) và đơn.
 */

import { useMutation, useQueryClient } from "@tanstack/react-query";

import { toast } from "@/components/shared/Toast";
import { api } from "@/lib/api/client";
import type { ApiError } from "@/lib/api/error";
import { ORDERS_QUERY_ROOT } from "@/lib/api/query-keys";
import {
  SHORTFALL_TEXT,
  customerShortfallCardSchema,
  type CustomerShortfallCard,
  type ShortfallChoice,
} from "@/lib/domain/shortfall-card";

import { chatKeys } from "./chat-query-keys";

export interface ChatShortfallChoice {
  orderId: string;
  cardId: string;
  choice: ShortfallChoice;
  version: number | null | undefined;
}

export async function chooseShortfallInChat(
  input: ChatShortfallChoice,
): Promise<CustomerShortfallCard> {
  const path = `/orders/me/${encodeURIComponent(input.orderId)}/shortfall-cards/${encodeURIComponent(input.cardId)}/choice`;
  const { data } = await api.post<unknown>(path, {
    choice: input.choice,
    version: input.version ?? null,
  });
  return customerShortfallCardSchema.parse(data);
}

export function useChooseShortfallInChat(conversationId: string) {
  const client = useQueryClient();
  return useMutation<CustomerShortfallCard, ApiError, ChatShortfallChoice>({
    mutationFn: chooseShortfallInChat,
    onSuccess: () => toast.success(SHORTFALL_TEXT.sent, SHORTFALL_TEXT.awaitingSales),
    onSettled: () => {
      void client.invalidateQueries({ queryKey: chatKeys.messages(conversationId) });
      void client.invalidateQueries({ queryKey: ORDERS_QUERY_ROOT });
    },
  });
}
