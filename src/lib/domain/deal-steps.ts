import type { OrderDisplayGroupKey } from "./status-map";

/**
 * The papers a deal leaves behind it, in the order the work is done: the sheets of its docket. The print samples are
 * approved within the production: they are no paper of their own. How far an order has come is told by its way
 * (`order-way.ts`), which has a stage for each of its states.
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
  /** Some of its goods have left the warehouse. An order on hold does not say where it was; this does. */
  wentOut?: boolean | undefined;
  /** Installments paid and in all, when they are known. */
  paid?: number | null | undefined;
  total?: number | null | undefined;
  /** An invoice has been issued; undefined while nobody has looked. */
  invoiced?: boolean | undefined;
}

/** The step an order stands at. One on hold since its goods went out is held at its delivery, not at its printing. */
export const stepAt = ({
  group,
  wentOut,
}: Pick<DealFacts, "group" | "wentOut">): DealStepId | null =>
  wentOut && group === "UNDER_REVIEW" ? "shipping" : DEAL_PLACE[group];

/** Paid just now: its state still says it waits for the money, and the work it waited for is what comes next. */
const PAID_UP = "production";

/**
 * The six steps of an order. A payment left open never reads as done, whatever has been delivered since, nor one nobody
 * knows of while the order is under way.
 */
export function orderSteps({ group, wentOut, paid, total, invoiced }: DealFacts): DealSteps {
  const known = total != null && total > 0 && paid != null;
  const settled = known && paid >= total;
  const own = stepAt({ group, wentOut });
  const place = settled && own === "payments" ? PAID_UP : own;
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

/** Accepted: its order and the contract are being drawn up, and the customer does not see them yet. */
const TAKEN_QUOTES: ReadonlySet<string> = new Set(["ACCEPTED", "CONVERTED"]);
const CLOSED_QUOTES: ReadonlySet<string> = new Set(["EXPIRED", "CANCELLED"]);

/**
 * A quote that no order can be seen of yet: the first paper, and all the rest to come; none will follow one that is
 * closed. A status newer than this FE is not taken for a closed one.
 */
export function quoteSteps(status: string | null | undefined): DealSteps {
  if (status && TAKEN_QUOTES.has(status)) return orderSteps({ group: "CONTRACT_UPDATING" });
  const rest = status && !CLOSED_QUOTES.has(status) ? "next" : "off";
  return {
    quote: rest === "next" ? "now" : "off",
    contract: rest,
    payments: rest,
    production: rest,
    shipping: rest,
    invoices: rest,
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
