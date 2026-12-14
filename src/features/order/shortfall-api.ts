/**
 * Thẻ "Giao thiếu N thùng" của khách (hợp đồng API P7 §C; kltn-docs 17 §4.16 bước 72):
 *
 *   GET  /orders/me/{orderId}/shortfall-cards — thẻ của đơn mình (chỉ đọc)
 *
 * GT-43 (hợp đồng API P8 §L1): khách không chọn hướng nữa — `POST …/shortfall-cards/{cardId}/choice` đã bỏ ở BE.
 *
 * Trả DTO đã parse; schema khách (`lib/domain/shortfall-card`) bỏ mọi ô nội bộ.
 */

import { api } from "@/lib/api/client";
import {
  customerShortfallCardSchema,
  type CustomerShortfallCard,
} from "@/lib/domain/shortfall-card";

const cardsPath = (orderId: string) => `/orders/me/${encodeURIComponent(orderId)}/shortfall-cards`;

export async function getMyShortfallCards(
  orderId: string,
  signal?: AbortSignal,
): Promise<CustomerShortfallCard[]> {
  const { data } = await api.get<unknown>(cardsPath(orderId), signal ? { signal } : {});
  return customerShortfallCardSchema.array().parse(data);
}
