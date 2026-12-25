import { STORE_ROUTES } from "@/constants";
import { lastDayToSendBack } from "@/lib/domain/return-window";
import { daysUntil, formatDate } from "@/lib/format/date";
import { formatNumber } from "@/lib/format/number";
import { installmentShortName, type Installment } from "@/lib/installments";
import type { DeliveryAsk } from "@/lib/orders/face";
import type { QuotesToAnswer, ReturnsToSend } from "@/lib/orders/waiting-lists";
import type { PrintSample } from "@/lib/print-samples";

import type { ContractTerms, OrderRows, ReturnedDesigns } from "./api";

export type WaitingKind =
  "delivery" | "payment" | "quote" | "contract" | "sample" | "return" | "design";

/** One thing the customer has to do, with the goods it is about. */
export interface WaitingItem {
  kind: WaitingKind;
  key: string;
  title: string;
  /** What the goods are called, as far as the list it comes from says. */
  goods: string | null;
  /** The order, or the quote, whose goods it is about, for their picture and their name. */
  orderId?: string | null | undefined;
  quoteId?: string | undefined;
  /** Which of the order's goods, where it is not about all of them: a sample by its code, a return by its own lines. */
  sku?: string | null | undefined;
  returnId?: string | undefined;
  number: string | null;
  /** The last day to do it. */
  by?: string | null | undefined;
  overdue?: boolean;
  /** Since when it waits, where no day is set. */
  since?: string | null | undefined;
  amount?: { value: number; currency: string } | null;
  href: string;
  /** Of a card that stands for all of its kind. */
  many?: number;
}

export interface Waiting {
  total: number;
  items: WaitingItem[];
}

const money = (value: number | null | undefined, currency: string | null | undefined) =>
  value == null ? null : { value, currency: currency || "VND" };

export const quotesWaiting = ({ items, totalElements }: QuotesToAnswer): Waiting => ({
  total: totalElements,
  items: items.map((quote) => ({
    kind: "quote",
    key: `quote-${quote.id}`,
    title: quote.kind === "SUPPLEMENT" ? "Trả lời báo giá bổ sung" : "Trả lời báo giá",
    goods: quote.firstItemName ?? null,
    quoteId: quote.id,
    number: quote.quoteNumber,
    by: quote.validUntil,
    amount: money(quote.total, quote.currency),
    href: STORE_ROUTES.account.quotes.detail(quote.id),
  })),
});

/** Something about the contract is settled first (17 §6.4): its supplement is a quote to answer, and waits as one. */
const signable = (terms: ContractTerms | undefined) =>
  !terms ||
  (terms.canSign !== false &&
    !terms.openSupplement &&
    !terms.mergeAskPending &&
    !terms.supplementInPreparation);

/**
 * The BE keeps an order waiting for its contract until the company has signed too: that is not for the customer to do.
 * `termsOf`: what the contract itself says, undefined where it could not be read.
 */
export function contractsWaiting(
  { items, totalElements }: OrderRows,
  termsOf: (orderId: string) => ContractTerms | undefined = () => undefined,
): Waiting {
  const unsigned = items.filter(
    ({ orderId, contractStatus }) =>
      contractStatus !== "CUSTOMER_SIGNED" && signable(termsOf(orderId)),
  );
  return {
    total: totalElements - (items.length - unsigned.length),
    items: unsigned.map((order) => ({
      kind: "contract",
      key: `contract-${order.orderId}`,
      title: "Ký hợp đồng",
      goods: order.firstItemName ?? null,
      orderId: order.orderId,
      number: order.orderNumber,
      by: termsOf(order.orderId)?.signBy,
      since: order.placedAt,
      amount: money(order.total, order.currency),
      href: `${STORE_ROUTES.account.orders.detail(order.orderId)}?tab=contract`,
    })),
  };
}

/** Deliveries that wait for the customer's word: goods nobody took in, cartons that did not come. */
export function deliveriesWaiting(
  { items }: OrderRows,
  askOf: (orderId: string) => DeliveryAsk | null | undefined,
): Waiting {
  const asking = items.flatMap((order): WaitingItem[] => {
    const ask = askOf(order.orderId);
    if (!ask) return [];
    return [
      {
        kind: "delivery",
        key: `delivery-${order.orderId}`,
        title: "Trả lời về lần giao",
        goods: order.firstItemName ?? null,
        orderId: order.orderId,
        number: order.orderNumber,
        by: ask.by,
        href: `${STORE_ROUTES.account.orders.detail(order.orderId)}?tab=shipping`,
      },
    ];
  });
  return { total: asking.length, items: asking };
}

/** "Chuyển khoản đợt 1"; a fee goes by its own name. */
const payTitle = (installment: Installment) => {
  const name = installmentShortName(installment);
  return `Chuyển khoản ${name.charAt(0).toLocaleLowerCase("vi")}${name.slice(1)}`;
};

export const paymentsWaiting = (due: readonly Installment[]): Waiting => ({
  total: due.length,
  items: due.map((installment) => ({
    kind: "payment",
    key: `payment-${installment.installmentId}`,
    title: payTitle(installment),
    goods: null,
    orderId: installment.orderId,
    number: installment.orderNumber,
    by: installment.dueDate,
    overdue: installment.overdue,
    amount: money(installment.outstanding, installment.currency),
    href: `${STORE_ROUTES.account.orders.detail(installment.orderId)}?tab=payments`,
  })),
});

export function samplesWaiting(samples: readonly PrintSample[]): Waiting {
  const items = samples.flatMap((sample): WaitingItem[] => {
    const round = sample.rounds.find(({ id }) => id === sample.waitingRoundId);
    if (!sample.waitingRoundId) return [];
    return [
      {
        kind: "sample",
        key: `sample-${sample.waitingRoundId}`,
        title: "Duyệt mẫu in",
        goods: round?.skus[0]?.name ?? null,
        sku: round?.skus[0]?.sku,
        orderId: sample.salesOrderId,
        number: sample.salesOrderNumber ?? null,
        since: round?.openedAt,
        href: STORE_ROUTES.printSamples.round(sample.waitingRoundId),
      },
    ];
  });
  return { total: items.length, items };
}

export const designsWaiting = ({ items, totalElements }: ReturnedDesigns): Waiting => ({
  total: totalElements,
  items: items.map((design) => ({
    kind: "design",
    key: `design-${design.id}`,
    title: "Sửa thiết kế",
    goods: design.name ?? null,
    number: null,
    since: design.reviewedAt,
    href: STORE_ROUTES.design.detail(design.id),
  })),
});

export const returnsWaiting = ({ items, totalElements }: ReturnsToSend): Waiting => ({
  total: totalElements,
  items: items.map((row) => ({
    kind: "return",
    key: `return-${row.id}`,
    title: "Gửi hàng trả về",
    goods: null,
    orderId: row.orderId,
    returnId: row.id,
    number: row.orderNumber ?? row.rmaNumber ?? null,
    by: lastDayToSendBack(row.returnDeadline),
    since: row.decidedAt,
    href: STORE_ROUTES.account.returns.detail(row.id),
  })),
});

/** All kinds in one line: what is past its day, then the nearest day, then what has waited longest. */
export function inOrder(kinds: readonly Waiting[]): Waiting {
  const day = (at: string | null | undefined) => (at ? Date.parse(at) : Number.POSITIVE_INFINITY);
  const items = kinds
    .flatMap((kind) => kind.items)
    .sort((a, b) => {
      const late = Number(b.overdue ?? false) - Number(a.overdue ?? false);
      if (late !== 0) return late;
      if (day(a.by) !== day(b.by)) return day(a.by) < day(b.by) ? -1 : 1;
      if (day(a.since) !== day(b.since)) return day(a.since) < day(b.since) ? -1 : 1;
      return 0;
    });
  return { total: kinds.reduce((sum, kind) => sum + kind.total, 0), items };
}

/** What several of a kind are called together, and the list they are all in. */
const TOGETHER: Record<WaitingKind, { title: (count: string) => string; href: string }> = {
  delivery: {
    title: (count) => `Trả lời về ${count} lần giao`,
    href: `${STORE_ROUTES.account.orders.list}?xem=dang-lam`,
  },
  payment: {
    title: (count) => `Chuyển khoản ${count} đợt`,
    href: STORE_ROUTES.account.payments,
  },
  quote: { title: (count) => `Trả lời ${count} báo giá`, href: STORE_ROUTES.account.quotes.list },
  contract: {
    title: (count) => `Ký ${count} hợp đồng`,
    href: `${STORE_ROUTES.account.orders.list}?xem=can-xu-ly`,
  },
  sample: { title: (count) => `Duyệt ${count} mẫu in`, href: STORE_ROUTES.printSamples.list },
  return: {
    title: (count) => `Gửi hàng của ${count} yêu cầu trả`,
    href: STORE_ROUTES.account.returns.list,
  },
  design: { title: (count) => `Sửa ${count} thiết kế`, href: STORE_ROUTES.design.projects },
};

/**
 * One card for each kind of work, the most pressing kind first: five payments side by side would hide the contract that
 * waits behind them. A card of several wears the goods and the day of the most pressing one, and leads to their list.
 * Where all is of one kind, the first of it one by one say more than their sum.
 */
export function byKind(items: readonly WaitingItem[]): WaitingItem[] {
  const kinds = new Map<WaitingKind, WaitingItem[]>();
  for (const item of items) kinds.set(item.kind, [...(kinds.get(item.kind) ?? []), item]);
  if (kinds.size === 1) return [...items];
  return [...kinds.values()].flatMap((same) => {
    const [first] = same;
    if (!first || same.length === 1) return same;
    const { title, href } = TOGETHER[first.kind];
    const sums = same.flatMap(({ amount }) => amount ?? []);
    const oneCurrency = sums.every(({ currency }) => currency === sums[0]?.currency);
    return [
      {
        ...first,
        key: first.kind,
        title: title(formatNumber(same.length)),
        href,
        many: same.length,
        amount:
          sums[0] && oneCurrency
            ? {
                value: sums.reduce((sum, { value }) => sum + value, 0),
                currency: sums[0].currency,
              }
            : null,
      },
    ];
  });
}

/** "Còn 2 ngày", "Quá hạn 3 ngày", "Hạn 26/12/2026", or since when: the one word on time a card says. */
export function whenText(
  { by, overdue, since }: Pick<WaitingItem, "by" | "overdue" | "since">,
  now: Date = new Date(),
): string | null {
  if (by) {
    const left = daysUntil(by, now);
    if (overdue || left < 0) return left < 0 ? `Quá hạn ${formatNumber(-left)} ngày` : "Đã quá hạn";
    if (left === 0) return "Hạn hôm nay";
    return left <= 7 ? `Còn ${formatNumber(left)} ngày` : `Hạn ${formatDate(by)}`;
  }
  if (overdue) return "Đã quá hạn";
  if (!since) return null;
  const waited = -daysUntil(since, now);
  return waited <= 0 ? "Từ hôm nay" : `Đã chờ ${formatNumber(waited)} ngày`;
}
