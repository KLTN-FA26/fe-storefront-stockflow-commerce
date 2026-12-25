import { STORE_ROUTES } from "@/constants";

import {
  DEAL_STEPS,
  orderSteps,
  quoteSteps,
  type DealStepId,
  type DealSteps,
  type DealStepState,
} from "@/lib/domain/deal-steps";
import { SHORTFALL_TEXT } from "@/lib/domain/shortfall-card";
import {
  CONTRACT_STATUS,
  ORDER_STATUS,
  quoteStatusMetaOf,
  statusMetaOf,
} from "@/lib/domain/status-map";
import { daysUntil } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { deliveryFailureMeta, productionStageMeta } from "./after-sales-labels";
import { orderGroupOf } from "./context-status";
import { shipmentStatusMeta } from "./labels";
import { dayMonth } from "./when";

import type { Ask } from "./asks";
import type { ChatDeal, ChatMessage } from "./types";

export interface DocketRow {
  id: DealStepId;
  state: DealStepState;
  /** The one thing to know of the paper; null while there is none. */
  fact: string | null;
  href: string | null;
}

export interface Docket {
  steps: DealSteps;
  /** What it waits for the customer to do; else where it stands, in the words of its own page. */
  state: string;
  number: string | null;
  href: string | null;
  rows: DocketRow[];
}

const OPEN_QUOTE = new Set(["SENT", "CHANGES_REQUESTED", "ACCEPTED"]);

const amount = (value: number, currency: string | null | undefined) =>
  formatMoney(value, currency === "USD" || currency === "CNY" ? currency : "VND");

/** When the rest is due; nothing where a part is asked for already and the plan names no day. */
function dueFact({ nextDueDate }: NonNullable<ChatDeal["installments"]>, asked: boolean): string {
  if (nextDueDate) {
    return `, ${daysUntil(nextDueDate) < 0 ? "quá hạn từ" : "hạn"} ${dayMonth(nextDueDate)}`;
  }
  return asked ? "" : ", chưa đến hạn";
}

function paymentFact(
  { installments: plan, order }: ChatDeal,
  asked: boolean,
  headline: Ask | undefined,
): string | null {
  if (!plan || plan.total === 0) return null;
  if (plan.paid >= plan.total) return `Đã trả đủ ${plan.total} đợt`;
  const left = plan.outstanding ? `, còn ${amount(plan.outstanding, order?.currency)}` : "";
  const said = `${plan.paid}/${plan.total} đợt`;
  // All that is left is what the headline asks for, with its day.
  if (headline?.amount && left.endsWith(headline.amount)) return said;
  return `${said}${left}${dueFact(plan, asked)}`;
}

const GOT_THERE = new Set(["DELIVERED", "DELIVERED_WITH_EXCEPTIONS"]);

function shippingFact({ shipping }: ChatDeal): string | null {
  const trips = shipping?.shipments ?? [];
  const batches = shipping?.deliveryBatches ?? 0;
  const delivered = trips.filter(({ status }) => GOT_THERE.has(status ?? "")).length;
  if (batches > 0) return `${delivered}/${batches} đợt đã giao`;
  if (trips.length === 0) return null;
  if (delivered === trips.length) return "Đã giao";
  return delivered > 0 ? `${delivered}/${trips.length} chuyến đã giao` : "Đang giao";
}

/**
 * What the order says of itself while a delivery is not settled, where its own state would still say "on its way": the
 * words of its page. Goods nobody took come before cartons that are missing.
 */
function openDeliveryOf(deal: ChatDeal, timeline: readonly ChatMessage[]): string | null {
  const nobodyTook = shipmentStatusMeta("DELIVERY_FAILED").label;
  let missing: string | null = null;
  for (const { card } of [...timeline].reverse()) {
    if (card?.state !== "OPEN") continue;
    const { view } = card;
    if (view.type === "DELIVERY_FAILURE" && view.payload.orderId === deal.order?.id) {
      const { status } = view.payload;
      if (status === "OPEN") return nobodyTook;
      if (status === "REDELIVERY" || status === "AWAITING_CUSTOMER") {
        return deliveryFailureMeta(status).label;
      }
    }
    if (view.type === "DELIVERY_SHORTFALL" && view.payload.orderId === deal.order?.id) {
      if (view.payload.status === "SENT") {
        missing ??= SHORTFALL_TEXT.title(view.payload.missingCartons);
      }
    }
  }
  const [latest] = [...(deal.shipping?.shipments ?? [])].sort((a, b) =>
    (b.handedOverAt ?? "").localeCompare(a.handedOverAt ?? ""),
  );
  return latest?.status === "DELIVERY_FAILED" ? nobodyTook : missing;
}

function invoiceFact({ invoices }: ChatDeal): string | null {
  const [only] = invoices;
  if (!only) return null;
  return invoices.length > 1
    ? `${invoices.length} hóa đơn`
    : `Số ${only.invoiceNumber != null ? String(only.invoiceNumber).padStart(7, "0") : (only.code ?? "")}`.trim();
}

/** The latest word on an order's printing among the papers of the talk (one card per delivery batch). */
function productionStageOf(
  timeline: readonly ChatMessage[],
  orderId: string | null | undefined,
): string | null {
  for (const message of [...timeline].reverse()) {
    const view = message.card?.view;
    if (view?.type === "PRODUCTION_PROGRESS" && view.payload.orderId === orderId) {
      return view.payload.stage;
    }
  }
  return null;
}

/** Whose row would only say again what the headline asks for. */
const ROW_OF_ASK: Partial<Record<Ask["kind"], DealStepId>> = {
  QUOTE: "quote",
  CONTRACT: "contract",
  SAMPLE_APPROVAL: "production",
};

/**
 * A deal as its docket shows it: how far it has come, and its six papers in the order the work is done, each with the one
 * thing to know of it and the way to it on the order's own page (a quote without an order has only the quote's).
 * `asks`: what it asks of the customer, the most pressing first; that is its headline before anything else.
 */
export function docketOf(
  deal: ChatDeal,
  timeline: readonly ChatMessage[] = [],
  asks: readonly Ask[] = [],
): Docket {
  const { quote, order, contract, installments } = deal;
  const stage = productionStageOf(timeline, order?.id);
  const group = order?.status ? orderGroupOf(order.status) : null;
  const steps = group
    ? orderSteps({
        group,
        paid: installments?.paid,
        total: installments?.total,
        // A deal told from the talk's contexts alone has no quote: nobody has looked for its invoices.
        invoiced: deal.invoices.length > 0 || (quote ? false : undefined),
      })
    : quoteSteps(OPEN_QUOTE.has(quote?.status ?? ""));
  const quoteHref = quote ? STORE_ROUTES.account.quotes.detail(quote.id) : null;
  const orderHref = order ? STORE_ROUTES.account.orders.detail(order.id) : null;
  const [ask] = asks;
  const toPay = group === "AWAITING_PAYMENT" || asks.some(({ kind }) => kind === "TRANSFER");
  const signsLater = contract?.status === "SENT" && order && ask?.kind === "QUOTE";
  const facts: Record<DealStepId, string | null> = {
    quote: quote?.status ? quoteStatusMetaOf(quote.status).label : null,
    contract: signsLater
      ? "Ký sau khi trả lời báo giá"
      : contract?.status
        ? statusMetaOf(CONTRACT_STATUS, contract.status, "Đang cập nhật").label
        : null,
    payments: paymentFact(deal, toPay, ask),
    production:
      steps.production === "done" ? "Đã in xong" : stage ? productionStageMeta(stage).label : null,
    shipping:
      shippingFact(deal) ??
      (steps.shipping === "done" ? "Đã giao" : group === "SHIPPING" ? "Đang giao" : null),
    invoices: invoiceFact(deal),
  };
  const unsettled = steps.shipping === "now" ? openDeliveryOf(deal, timeline) : null;
  const state =
    ask?.state ??
    unsettled ??
    (group ? ORDER_STATUS[group].label : quoteStatusMetaOf(quote?.status).label);
  const said = (id: DealStepId) =>
    facts[id] === state || (ask && ROW_OF_ASK[ask.kind] === id && facts[id]?.startsWith("Chờ"));
  return {
    steps,
    state,
    number: order?.number ?? quote?.number ?? null,
    href: orderHref ?? quoteHref,
    rows: DEAL_STEPS.map((id) => ({
      id,
      state: steps[id],
      // A quote alone stands where its own row stands: said once.
      fact: said(id) ? null : facts[id],
      href:
        steps[id] === "next" || steps[id] === "off"
          ? null
          : orderHref
            ? `${orderHref}?tab=${id}`
            : id === "quote"
              ? quoteHref
              : null,
    })),
  };
}
