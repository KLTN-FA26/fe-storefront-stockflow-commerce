import { SHORTFALL_TEXT } from "@/lib/domain/shortfall-card";
import { daysUntil } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { deliveryFailureMeta, productionStageMeta } from "./after-sales-labels";
import { shipmentStatusMeta } from "./labels";
import { dayMonth } from "./when";

import type { DealStepState } from "@/lib/domain/deal-steps";
import type { OrderDisplayGroupKey } from "@/lib/domain/status-map";
import type { Ask } from "./asks";
import type { ChatDeal, ChatMessage } from "./types";

/*
 * The one thing a docket says of each paper, as far as the deal and the papers in the talk tell it; null while there is
 * nothing to say. Pure.
 */

const amount = (value: number, currency: string | null | undefined) =>
  formatMoney(value, currency === "USD" || currency === "CNY" ? currency : "VND");

/** When the rest is due; nothing where a part is asked for already and the plan names no day. */
function dueFact({ nextDueDate }: NonNullable<ChatDeal["installments"]>, asked: boolean): string {
  if (nextDueDate) {
    return `, ${daysUntil(nextDueDate) < 0 ? "quá hạn từ" : "hạn"} ${dayMonth(nextDueDate)}`;
  }
  return asked ? "" : ", chưa đến hạn";
}

export function paymentFact(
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

/** An order whose goods are not being made yet, though that is the next thing to come, in the words of its page. */
const PRODUCTION_AHEAD: Partial<Record<OrderDisplayGroupKey, string>> = {
  AWAITING_PAYMENT: "Sắp bắt đầu",
  CONFIRMED: "Sắp bắt đầu",
  UNDER_REVIEW: "Đơn đang được xem xét",
};

export function productionFact(
  { order }: ChatDeal,
  timeline: readonly ChatMessage[],
  group: OrderDisplayGroupKey | null,
  step: DealStepState,
): string | null {
  if (step === "done") return "Đã in xong";
  const stage = productionStageOf(timeline, order?.id);
  if (stage) return productionStageMeta(stage).label;
  return (step === "now" && group && PRODUCTION_AHEAD[group]) || null;
}

/** What the order's own state tells of its delivery; nothing of goods that came back, which its headline names. */
const DELIVERY_BY_STATE: Partial<Record<OrderDisplayGroupKey, string>> = {
  PREPARING: "Chưa giao",
  SHIPPING: "Đang giao",
  DELIVERED: "Đã giao",
  RETURN_REQUESTED: "Đã giao",
  COMPLETED: "Đã giao",
  CLOSED: "Đã giao",
};

const GOT_THERE = new Set(["DELIVERED", "DELIVERED_WITH_EXCEPTIONS"]);
const CAME_BACK = new Set(["DELIVERY_FAILED", "RETURNED"]);

/** The deliveries as they are counted. `open`: what is said of one that is not settled (`openDeliveryOf`). */
export function shippingFact(
  { shipping }: ChatDeal,
  group: OrderDisplayGroupKey | null,
  open: string | null,
): string | null {
  const trips = shipping?.shipments ?? [];
  const batches = shipping?.deliveryBatches ?? 0;
  const delivered = trips.filter(({ status }) => GOT_THERE.has(status ?? "")).length;
  if (batches > 0) return `${delivered}/${batches} đợt đã giao`;
  if (delivered > 0) {
    return delivered === trips.length ? "Đã giao" : `${delivered}/${trips.length} chuyến đã giao`;
  }
  if (trips.some(({ status }) => status === "HANDED_OVER")) return "Đang giao";
  return open ?? ((group && DELIVERY_BY_STATE[group]) || null);
}

/**
 * What the order says of itself while a delivery is not settled, where its own state would still say "on its way": the
 * words of its page. Goods nobody took come before cartons that are missing.
 */
export function openDeliveryOf(deal: ChatDeal, timeline: readonly ChatMessage[]): string | null {
  const nobodyTook = shipmentStatusMeta("DELIVERY_FAILED").label;
  const [latest] = [...(deal.shipping?.shipments ?? [])].sort((a, b) =>
    (b.handedOverAt ?? "").localeCompare(a.handedOverAt ?? ""),
  );
  // Goods to be taken there again stay a case until the new trip has got there (GT-30): once it has left, they are on
  // their way.
  const comesAgain = !latest || CAME_BACK.has(latest.status ?? "");
  let missing: string | null = null;
  for (const { card } of [...timeline].reverse()) {
    if (card?.state !== "OPEN") continue;
    const { view } = card;
    if (view.type === "DELIVERY_FAILURE" && view.payload.orderId === deal.order?.id) {
      const { status } = view.payload;
      if (status === "OPEN") return nobodyTook;
      if ((status === "REDELIVERY" && comesAgain) || status === "AWAITING_CUSTOMER") {
        return deliveryFailureMeta(status).label;
      }
    }
    if (view.type === "DELIVERY_SHORTFALL" && view.payload.orderId === deal.order?.id) {
      if (view.payload.status === "SENT") {
        missing ??= SHORTFALL_TEXT.title(view.payload.missingCartons);
      }
    }
  }
  return latest?.status === "DELIVERY_FAILED" ? nobodyTook : missing;
}

export function invoiceFact({ invoices }: ChatDeal): string | null {
  const [only] = invoices;
  if (!only) return null;
  return invoices.length > 1
    ? `${invoices.length} hóa đơn`
    : `Số ${only.invoiceNumber != null ? String(only.invoiceNumber).padStart(7, "0") : (only.code ?? "")}`.trim();
}
