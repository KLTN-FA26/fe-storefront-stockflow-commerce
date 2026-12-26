import { queryOptions, useQuery } from "@tanstack/react-query";
import { z } from "zod";

import { api } from "@/lib/api/client";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { ORDERS_QUERY_ROOT, QUOTES_QUERY_ROOT } from "@/lib/api/query-keys";
import { customerShortfallCardSchema } from "@/lib/domain/shortfall-card";
import { vnDayOf } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";

const text = z.string().nullish();
const lineDto = z.object({
  lineId: text,
  sku: text,
  designName: text,
  productName: text,
  variantName: text,
  previewUrl: text,
});
const faceDto = z.object({
  lines: z.array(lineDto).catch([]),
  openSupplement: z.unknown().optional(),
  shipments: z
    .array(z.object({ status: z.string() }))
    .nullish()
    .catch(null),
  deliveryFailures: z
    .array(z.object({ state: z.string(), replyDueOn: text, decisionDueAt: text }))
    .nullish()
    .catch(null),
});

/** One line of a deal as a picture can show it, and as another paper of the deal can point to it. */
export interface FaceGoods {
  lineId: string | null;
  sku: string | null;
  said: readonly (string | null | undefined)[];
  src: string | null;
}

/** The deliveries of an order ask something of its customer: goods were brought back, or cartons are missing. */
export interface DeliveryAsk {
  /** The first of the days to answer by (`2026-12-28`). */
  by: string | null;
}

/** What a deal looks like: the picture of its first design, and the words its goods are told by. */
export interface OrderFace {
  src: string | null;
  said: readonly (string | null | undefined)[];
  goods: readonly FaceGoods[];
  /** An addition to its quote waits for an answer: its contract cannot be signed before that. */
  supplement: boolean;
  delivery: DeliveryAsk | null;
  /**
   * What the order says of itself while a delivery is not settled, asked about or not, where its own state would still
   * say "on its way": the words of its page. Null once all are.
   */
  unsettled: string | null;
}

const goodsOf = (line: z.infer<typeof lineDto>): FaceGoods => ({
  lineId: line.lineId ?? null,
  sku: line.sku ?? null,
  said: [line.designName, line.productName, line.variantName, line.sku],
  src: line.previewUrl ?? null,
});

const DAY_MS = 86_400_000;
/** While one of these, a delivery that failed waits for the customer's word (BE CustomerOrderDeliveryFailure.State). */
const ASKING = new Set(["OPEN", "AWAITING_DECISION", "AWAITING_CUSTOMER"]);
/** The goods are to be taken to the customer again; so the case stays until the new trip has got there. */
const COMES_AGAIN = new Set(["REDELIVERY", "REDELIVERY_SCHEDULED"]);
const CAME_BACK = new Set(["DELIVERY_FAILED", "RETURNED"]);

/** Answered by a day, or before an instant that is the start of the day after it. */
function lastDay(day: string | null | undefined, before?: string | null): string | null {
  if (day) return day;
  const end = Date.parse(before ?? "");
  return Number.isNaN(end) ? null : vnDayOf(new Date(end - DAY_MS));
}

/** The cartons missing from a delivery are told apart from the order; without them the rest is still worth showing. */
async function missingCartons(path: string, signal: AbortSignal) {
  try {
    const { data } = await api.get<unknown>(`${path}/shortfall-cards`, { signal });
    return customerShortfallCardSchema
      .array()
      .parse(data)
      .filter(({ status }) => status === "SENT");
  } catch {
    return [];
  }
}

/** What waits for the customer before what waits for a trip, goods that never came before cartons that are missing. */
function unsettledWords(asked: string | undefined, missing: number, again: boolean): string | null {
  if (asked) return asked === "AWAITING_CUSTOMER" ? "Hàng đang giữ ở kho" : "Chưa giao được";
  if (missing > 0) return `Giao thiếu ${formatNumber(missing)} thùng`;
  return again ? "Chờ giao lại" : null;
}

async function deliveriesOf(
  { shipments, deliveryFailures }: z.infer<typeof faceDto>,
  path: string,
  signal: AbortSignal,
): Promise<Pick<OrderFace, "delivery" | "unsettled">> {
  // Both come the oldest first.
  const [failures, trips] = [deliveryFailures ?? [], shipments ?? []];
  const asking = failures.filter(({ state }) => ASKING.has(state));
  const short = trips.some(({ status }) => status === "DELIVERED_WITH_EXCEPTIONS")
    ? await missingCartons(path, signal)
    : [];
  const again =
    COMES_AGAIN.has(failures.at(-1)?.state ?? "") &&
    trips.slice(-1).every(({ status }) => CAME_BACK.has(status));
  const days = [
    ...asking.map(({ replyDueOn, decisionDueAt }) => lastDay(replyDueOn, decisionDueAt)),
    ...short.map(({ chooseDueOn }) => lastDay(chooseDueOn)),
  ];
  return {
    delivery: days.length > 0 ? { by: days.filter((day) => day !== null).sort()[0] ?? null } : null,
    unsettled: unsettledWords(
      asking.at(-1)?.state,
      short.reduce((sum, { missingCartons: cartons }) => sum + cartons, 0),
      again,
    ),
  };
}

/** Read from the deal itself: neither the lists nor the cards of the BE carry a picture. */
const faceOptions = (
  root: typeof ORDERS_QUERY_ROOT | typeof QUOTES_QUERY_ROOT,
  under: string,
  id: string | null | undefined,
) =>
  queryOptions({
    queryKey: [...root, "face", id?.toLowerCase() ?? ""],
    queryFn: async ({ signal }): Promise<OrderFace> => {
      const path = `${under}/${encodeURIComponent(id ?? "")}`;
      const { data } = await api.get<unknown>(path, { signal });
      const deal = faceDto.parse(data);
      const goods = deal.lines.map(goodsOf);
      const first = goods.find(({ src }) => src) ?? goods[0];
      return {
        src: first?.src ?? null,
        said: first?.said ?? [],
        goods,
        supplement: Boolean(deal.openSupplement),
        ...(await deliveriesOf(deal, path, signal)),
      };
    },
    ...QUERY_TIMES.detail,
  });

export const orderFaceOptions = (orderId: string | null | undefined) =>
  faceOptions(ORDERS_QUERY_ROOT, "/orders/me", orderId);

/** The face of an order for a place that has only its number: a payment, a conversation, a row of a list. */
export const useOrderFace = (orderId: string | null | undefined, enabled = true) =>
  useQuery({ ...orderFaceOptions(orderId), enabled: Boolean(orderId) && enabled });

/** The face of a quote, for a list of quotes. */
export const useQuoteFace = (quoteId: string | null | undefined, enabled = true) =>
  useQuery({
    ...faceOptions(QUOTES_QUERY_ROOT, "/quotes", quoteId),
    enabled: Boolean(quoteId) && enabled,
  });
