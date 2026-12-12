/**
 * Thẻ "Giao thiếu N thùng" của khách (hợp đồng API P7 §C; kltn-docs 17 §4.16 bước 72):
 *
 *   GET  /orders/me/{orderId}/shortfall-cards — thẻ của đơn mình
 *   POST /orders/me/{orderId}/shortfall-cards/{cardId}/choice `{ choice, version }` — khách chọn hướng
 *
 * Trả DTO đã parse; schema khách (`lib/domain/shortfall-card`) bỏ mọi ô nội bộ.
 */

import { api } from "@/lib/api/client";
import {
  customerShortfallCardSchema,
  type CustomerShortfallCard,
  type ShortfallChoice,
} from "@/lib/domain/shortfall-card";

const cardsPath = (orderId: string) => `/orders/me/${encodeURIComponent(orderId)}/shortfall-cards`;

export async function getMyShortfallCards(
  orderId: string,
  signal?: AbortSignal,
): Promise<CustomerShortfallCard[]> {
  const { data } = await api.get<unknown>(cardsPath(orderId), signal ? { signal } : {});
  return customerShortfallCardSchema.array().parse(data);
}

export interface ChooseShortfallInput {
  orderId: string;
  cardId: string;
  choice: ShortfallChoice;
  version: number | null | undefined;
}

export async function chooseMyShortfall(
  input: ChooseShortfallInput,
): Promise<CustomerShortfallCard> {
  const { orderId, cardId, choice, version } = input;
  const { data } = await api.post<unknown>(
    `${cardsPath(orderId)}/${encodeURIComponent(cardId)}/choice`,
    { choice, version: version ?? null },
  );
  return customerShortfallCardSchema.parse(data);
}
