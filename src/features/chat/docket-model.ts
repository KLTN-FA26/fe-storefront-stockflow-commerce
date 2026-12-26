import { STORE_ROUTES } from "@/constants";
import { ORDER_INVOICES_LABELS } from "@/constants/order-invoices";
import {
  DEAL_STEPS,
  orderSteps,
  quoteSteps,
  type DealStepId,
  type DealStepState,
} from "@/lib/domain/deal-steps";
import { orderGroupOf } from "@/lib/domain/order-group";
import {
  placeOfOrder,
  placeOfQuote,
  type OrderPlace,
  type OrderStageId,
} from "@/lib/domain/order-way";
import {
  CONTRACT_STATUS,
  ORDER_STATUS,
  quoteStatusMetaOf,
  statusMetaOf,
} from "@/lib/domain/status-map";

import {
  invoiceFact,
  openDeliveryOf,
  paymentFact,
  productionFact,
  shippingFact,
} from "./docket-facts";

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
  /** How far it has come; null where there is no telling, and once it was called off. */
  place: OrderPlace | null;
  /** What it waits for the customer to do; else where it stands, in the words of its own page. */
  state: string;
  number: string | null;
  href: string | null;
  rows: DocketRow[];
}

/** Whose row would only say again what the headline asks for. */
const ROW_OF_ASK: Partial<Record<Ask["kind"], DealStepId>> = {
  QUOTE: "quote",
  CONTRACT: "contract",
  SAMPLE_APPROVAL: "production",
};

/** The stage a paper that waits for the customer belongs to. */
const STAGE_OF_ASK: Partial<Record<Ask["kind"], OrderStageId>> = {
  QUOTE: "quote",
  CONTRACT: "signing",
  TRANSFER: "payment",
};

/** The number goes with the state that is said: what a paper asks for may be another stage's. */
const asSaid = (place: OrderPlace | null, ask: Ask | undefined): OrderPlace | null =>
  place && ask && STAGE_OF_ASK[ask.kind] !== place.stage ? { ...place, counted: false } : place;

/**
 * A deal as its docket shows it: how far it has come, and its six papers in the order the work is done, each with the one
 * thing to know of it and the way to it on the order's own page (a quote without an order has only the quote's).
 * `asks`: what it asks of the customer, the most pressing first; that is its headline before anything else. `ownGroup`:
 * the state the order names itself, once it has been read.
 */
export function docketOf(
  deal: ChatDeal,
  timeline: readonly ChatMessage[] = [],
  asks: readonly Ask[] = [],
  ownGroup?: string | null,
): Docket {
  const { quote, order, contract, installments } = deal;
  const group = order?.status ? orderGroupOf(order.status, ownGroup) : null;
  // A trip is told of from the day its goods are handed over.
  const wentOut = (deal.shipping?.shipments ?? []).length > 0;
  // A deal told from the talk's contexts alone has no quote: nobody has looked for its invoices.
  const invoiced = deal.invoices.length > 0 || (quote ? false : undefined);
  const [paid, total] = [installments?.paid, installments?.total];
  const steps = group
    ? orderSteps({ group, wentOut, paid, total, invoiced })
    : quoteSteps(quote?.status);
  const quoteHref = quote ? STORE_ROUTES.account.quotes.detail(quote.id) : null;
  const orderHref = order ? STORE_ROUTES.account.orders.detail(order.id) : null;
  const [ask] = asks;
  const toPay = group === "AWAITING_PAYMENT" || asks.some(({ kind }) => kind === "TRANSFER");
  const signsLater = contract?.status === "SENT" && order && ask?.kind === "QUOTE";
  const unsettled = steps.shipping === "now" ? openDeliveryOf(deal, timeline) : null;
  const facts: Record<DealStepId, string | null> = {
    quote: quote?.status ? quoteStatusMetaOf(quote.status).label : null,
    contract: signsLater
      ? "Ký sau khi trả lời báo giá"
      : contract?.status
        ? statusMetaOf(CONTRACT_STATUS, contract.status, "Đang cập nhật").label
        : !order && steps.contract === "now"
          ? "Chúng tôi đang lập"
          : null,
    payments: paymentFact(deal, toPay, ask),
    production: productionFact(deal, timeline, group, steps.production),
    shipping: shippingFact(deal, group, unsettled),
    // The goods have come and it has not: the words of the order's page.
    invoices:
      steps.invoices === "now" && invoiced === false
        ? ORDER_INVOICES_LABELS.issuing
        : invoiceFact(deal),
  };
  const state =
    ask?.state ??
    unsettled ??
    (group ? ORDER_STATUS[group].label : quoteStatusMetaOf(quote?.status).label);
  const place = group
    ? placeOfOrder(group, unsettled ? "open" : wentOut ? "out" : null)
    : placeOfQuote(quote?.status);
  const said = (id: DealStepId) =>
    facts[id] === state || (ask && ROW_OF_ASK[ask.kind] === id && facts[id]?.startsWith("Chờ"));
  return {
    place: asSaid(place, ask),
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
