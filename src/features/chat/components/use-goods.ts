import { queryOptions, useQuery } from "@tanstack/react-query";

import { QUERY_TIMES } from "@/lib/api/query-client";
import { ORDERS_QUERY_ROOT, QUOTES_QUERY_ROOT } from "@/lib/api/query-keys";

import { goodsNameOf } from "../goods";
import { getOrderGoods, getQuoteGoods } from "../goods-api";

import type { Good } from "../goods";

/** The order or the quote whose goods are meant; the quote is read while there is no order. */
export interface GoodsRef {
  orderId?: string | null | undefined;
  quoteId?: string | null | undefined;
}

export interface Goods {
  /** Empty while they are being read; goods nothing is known of are one of no name. */
  goods: readonly Good[];
  /** What the customer knows them by; null while nothing names them. */
  name: string | null;
  /** The day they were ordered, or quoted. */
  day: string | null;
  /** The state the order names itself (BE CustomerOrders.StatusGroup); null while it has not been read. */
  group: string | null;
}

const NONE: readonly Good[] = [];
const UNKNOWN: readonly Good[] = [{ src: null, said: [] }];

/** The goods of one order. */
export const orderGoodsQuery = (orderId: string | null | undefined) =>
  queryOptions({
    queryKey: [...ORDERS_QUERY_ROOT, "goods", orderId?.toLowerCase() ?? ""],
    queryFn: ({ signal }) => getOrderGoods(orderId ?? "", signal),
    enabled: Boolean(orderId),
    ...QUERY_TIMES.detail,
  });

/**
 * The goods a paper, a deal or a conversation is about. Nothing the chat's own endpoints answer carries a picture, so
 * they are read from the order, or from the quote: one read of each, however often it is spoken of. `own`: what the
 * paper itself says of them, for as long as (or in case) nothing can be read.
 */
export function useGoods({ orderId, quoteId }: GoodsRef, own: readonly Good[] = NONE): Goods {
  const order = useQuery(orderGoodsQuery(orderId));
  const quote = useQuery({
    queryKey: [...QUOTES_QUERY_ROOT, "goods", quoteId?.toLowerCase() ?? ""],
    queryFn: ({ signal }) => getQuoteGoods(quoteId ?? "", signal),
    enabled: Boolean(quoteId) && (!orderId || order.isError),
    ...QUERY_TIMES.detail,
  });
  const read = order.data ?? quote.data;
  const unread = order.isLoading || quote.isLoading ? NONE : UNKNOWN;
  const goods = read?.goods.length ? read.goods : own.length > 0 ? own : unread;
  return {
    goods,
    name: goodsNameOf(goods),
    day: read?.day ?? null,
    group: order.data?.group ?? null,
  };
}
