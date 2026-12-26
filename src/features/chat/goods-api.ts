import { z } from "zod";

import { api } from "@/lib/api/client";

import type { Good } from "./goods";

const word = z.string().nullish();
const lineDto = z.object({
  sku: word,
  designName: word,
  productName: word,
  variantName: word,
  previewUrl: word,
});

export interface OrderedGoods {
  goods: Good[];
  /** Where an order stands in the words of its own page (BE CustomerOrders.StatusGroup); a quote has none. */
  group: string | null;
  /** When they were ordered, or quoted while there is no order: what tells two orders of the same goods apart. */
  day: string | null;
}

/** The goods of an order or a quote, line by line; the rest of it is its own page's to read. */
const goodsDto = z
  .object({
    lines: z.array(lineDto).catch([]),
    statusGroup: word,
    placedAt: word,
    sentAt: word,
    createdAt: word,
  })
  .transform(({ lines, statusGroup, placedAt, sentAt, createdAt }): OrderedGoods => ({
    goods: lines.map(({ previewUrl, designName, productName, variantName, sku }) => ({
      src: previewUrl ?? null,
      said: [designName, productName, variantName, sku],
    })),
    group: statusGroup ?? null,
    day: placedAt ?? sentAt ?? createdAt ?? null,
  }));

async function getGoods(path: string, id: string, signal: AbortSignal): Promise<OrderedGoods> {
  const { data } = await api.get<unknown>(`${path}/${encodeURIComponent(id)}`, { signal });
  return goodsDto.parse(data);
}

export const getOrderGoods = (orderId: string, signal: AbortSignal) =>
  getGoods("/orders/me", orderId, signal);

export const getQuoteGoods = (quoteId: string, signal: AbortSignal) =>
  getGoods("/quotes", quoteId, signal);
