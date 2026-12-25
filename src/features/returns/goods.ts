import { useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api/client";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { ORDERS_QUERY_ROOT } from "@/lib/api/query-keys";
import { retryTransient } from "@/lib/api/retry";
import { cartonsText } from "@/lib/domain/goods-count";
import { goodsName } from "@/lib/domain/goods-name";
import { formatNumber } from "@/lib/format/number";

import type { CustomerReturn, CustomerReturnLine } from "@/lib/returns";

const orderDto = z.object({
  lines: z
    .array(
      z.object({
        lineId: z.string(),
        designName: z.string().nullish(),
        previewUrl: z.string().nullish(),
        unitsPerCarton: z.number().int().positive().nullish(),
      }),
    )
    .catch([]),
});
type OrderLine = z.infer<typeof orderDto>["lines"][number];
export type OrderLines = Readonly<Record<string, OrderLine>>;

/** One line of a return as the customer knows it: by the name and the picture of the design, counted in cartons. */
export interface ReturnedGoods {
  line: CustomerReturnLine;
  name: string;
  /** Every word there is for the goods, for `GoodsPicture`. */
  said: readonly (string | null | undefined)[];
  src: string | null;
  unitsPerCarton: number | null;
}

/**
 * The lines of the order a return is about, by their id. A return only knows the product and its SKU code; the name of the
 * design, its picture and what a carton holds are the order's. Without them the page says what the return itself says.
 */
export function useOrderLines(orderId: string | null | undefined, enabled = true) {
  return useQuery({
    queryKey: [...ORDERS_QUERY_ROOT, "lines", orderId?.toLowerCase() ?? ""],
    queryFn: async ({ signal }): Promise<OrderLines> => {
      const { data } = await api.get<unknown>(`/orders/me/${encodeURIComponent(orderId ?? "")}`, {
        signal,
      });
      return Object.fromEntries(orderDto.parse(data).lines.map((line) => [line.lineId, line]));
    },
    enabled: Boolean(orderId) && enabled,
    retry: retryTransient,
    ...QUERY_TIMES.detail,
  });
}

export const returnedGoods = (
  request: Pick<CustomerReturn, "lines">,
  ordered: OrderLines | undefined,
): ReturnedGoods[] =>
  request.lines.map((line) => {
    const { designName, previewUrl, unitsPerCarton } = ordered?.[line.orderLineId] ?? {};
    return {
      line,
      name: goodsName({ ...line, designName }) ?? line.sku,
      said: [designName, line.productName, line.variantName, line.sku],
      src: previewUrl ?? null,
      unitsPerCarton: unitsPerCarton ?? null,
    };
  });

/** "2 thùng (2.000 cái)"; loose pieces, or goods whose carton is not known, are counted by the piece. */
export function amountText(pieces: number, unitsPerCarton: number | null): string {
  const whole = unitsPerCarton !== null && pieces % unitsPerCarton === 0;
  return cartonsText(whole ? pieces / unitsPerCarton : null, pieces);
}

/** All of a return's goods in one short count: "3 thùng", or pieces when one of them does not fill its cartons. */
export function countText(goods: readonly ReturnedGoods[]): string {
  const counts = goods.map(({ line, unitsPerCarton }) => ({
    pieces: line.requestedQuantity,
    cartons: unitsPerCarton ? line.requestedQuantity / unitsPerCarton : NaN,
  }));
  return counts.every(({ cartons }) => Number.isInteger(cartons))
    ? `${formatNumber(counts.reduce((sum, { cartons }) => sum + cartons, 0))} thùng`
    : `${formatNumber(counts.reduce((sum, { pieces }) => sum + pieces, 0))} cái`;
}
