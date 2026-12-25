import type { OrderDisplayGroupKey } from "./status-map";

/**
 * The way one deal goes, in the order the work is done; each step leaves its papers in the order. The print samples are
 * approved within the production: they are no step of their own.
 */
export const DEAL_STEPS = [
  "quote",
  "contract",
  "payments",
  "production",
  "shipping",
  "invoices",
] as const;
export type DealStepId = (typeof DEAL_STEPS)[number];

export const DEAL_STEP_LABEL: Readonly<Record<DealStepId, string>> = {
  quote: "Báo giá",
  contract: "Hợp đồng",
  payments: "Thanh toán",
  production: "Sản xuất",
  shipping: "Giao hàng",
  invoices: "Hóa đơn",
};

/**
 * `done`: settled. `now`: where the deal is. `part`: begun and left open while the work goes on (some installments paid,
 * the rest not due). `next`: still to come. `off`: will not come, the order was cancelled.
 */
export type DealStepState = "done" | "now" | "part" | "next" | "off";
export type DealSteps = Readonly<Record<DealStepId, DealStepState>>;

/** Which step an order stands at by its own state alone; `null`: past them all, or called off. */
export const DEAL_PLACE: Readonly<Record<OrderDisplayGroupKey, DealStepId | null>> = {
  CONTRACT_UPDATING: "contract",
  AWAITING_CONTRACT: "contract",
  AWAITING_PAYMENT: "payments",
  UNDER_REVIEW: "production",
  CONFIRMED: "production",
  AWAITING_STOCK: "production",
  IN_PRODUCTION: "production",
  UNKNOWN: "production",
  PREPARING: "shipping",
  SHIPPING: "shipping",
  DELIVERED: "invoices",
  RETURN_REQUESTED: "invoices",
  COMPLETED: null,
  CLOSED: null,
  RETURNED: null,
  PARTIALLY_RETURNED: null,
  CANCELLED: null,
};

export interface DealFacts {
  group: OrderDisplayGroupKey;
  /** Installments paid and in all, when they are known. */
  paid?: number | null | undefined;
  total?: number | null | undefined;
  /** An invoice has been issued; undefined while nobody has looked. */
  invoiced?: boolean | undefined;
}

/** Paid just now: its state still says it waits for the money, and the work it waited for is what comes next. */
const PAID_UP = "production";

/**
 * The six steps of an order. A payment left open never reads as done, whatever has been delivered since, nor one nobody
 * knows of while the order is under way.
 */
export function orderSteps({ group, paid, total, invoiced }: DealFacts): DealSteps {
  const known = total != null && total > 0 && paid != null;
  const settled = known && paid >= total;
  const place = settled && DEAL_PLACE[group] === "payments" ? PAID_UP : DEAL_PLACE[group];
  const at = place === null ? DEAL_STEPS.length : DEAL_STEPS.indexOf(place);
  const steps = Object.fromEntries(
    DEAL_STEPS.map((id, index) => [id, index < at ? "done" : index === at ? "now" : "next"]),
  ) as Record<DealStepId, DealStepState>;

  if (settled) steps.payments = "done";
  else if (steps.payments === "done" && (known || place !== null)) steps.payments = "part";
  if (invoiced) steps.invoices = steps.invoices === "next" ? "part" : "done";
  // Goods delivered, the invoice not yet there: it is waited for. Nothing kept is nothing to invoice.
  else if (invoiced === false && steps.invoices !== "next")
    steps.invoices = group === "RETURNED" ? "off" : "now";
  if (group !== "CANCELLED") return steps;

  return {
    quote: "done",
    contract: "off",
    payments: settled ? "done" : known && paid > 0 ? "part" : "off",
    production: "off",
    shipping: "off",
    invoices: invoiced ? "done" : "off",
  };
}

/** The step a deal stands at, counted from one; with nothing left to do it has reached the last and stands at none. */
export function stepReached(steps: DealSteps): { number: number; id: DealStepId | null } {
  const at = DEAL_STEPS.findIndex((id) => steps[id] === "now");
  return at < 0
    ? { number: DEAL_STEPS.length, id: null }
    : { number: at + 1, id: DEAL_STEPS[at] ?? null };
}

/** A quote that no order has come of yet: the first paper, and all the rest to come. */
export function quoteSteps(open: boolean): DealSteps {
  return {
    quote: open ? "now" : "off",
    contract: open ? "next" : "off",
    payments: open ? "next" : "off",
    production: open ? "next" : "off",
    shipping: open ? "next" : "off",
    invoices: open ? "next" : "off",
  };
}

/** What a step's state is called, for those who cannot see its mark. */
export const DEAL_STATE_SAID: Readonly<Record<DealStepState, string>> = {
  done: "đã xong",
  now: "đang ở bước này",
  part: "còn một phần",
  next: "chưa tới",
  off: "không thực hiện",
};
