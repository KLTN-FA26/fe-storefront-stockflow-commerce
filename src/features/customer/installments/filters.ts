import { parseAsStringLiteral } from "nuqs";

import { isDueNow, isPayable, type Installment } from "@/lib/installments";

/**
 * Where the "Thanh toán" page opens (`loc` in the URL, SF-UX-39). The BE takes one status and no "overdue", so the page
 * reads the customer's installments once and sorts them here, all of them on one page: an address with `loc` goes to the
 * part it names, and `da-tra` and `tat-ca` open what is folded.
 */
const PAYMENT_FILTERS = ["can-tra", "qua-han", "chua-den-han", "da-tra", "tat-ca"] as const;
export type PaymentFilter = (typeof PAYMENT_FILTERS)[number];

export const paymentFilterParser = parseAsStringLiteral(PAYMENT_FILTERS)
  .withDefault("can-tra")
  .withOptions({ history: "push", scroll: false });

/** The parts of the page, by the id of what an address leads to. */
export const PAYMENT_PARTS = {
  due: "payments-due",
  later: "payments-later",
  paid: "payments-paid",
} as const;

/** Where on the page an address leads; null for the page's own beginning. */
export const partOf = (filter: PaymentFilter): string | null =>
  ({
    "qua-han": PAYMENT_PARTS.due,
    "chua-den-han": PAYMENT_PARTS.later,
    "da-tra": PAYMENT_PARTS.paid,
    "can-tra": null,
    "tat-ca": null,
  })[filter];
export const opensPaid = (filter: PaymentFilter) => filter === "da-tra" || filter === "tat-ca";

type Row = Pick<
  Installment,
  "status" | "overdue" | "outstanding" | "dueDate" | "seq" | "reachedAt" | "milestone"
>;

const isLate = (row: Row) => row.overdue && isPayable(row);
/** Due, and goods wait for it: paid before they may leave (15 BR-07, BR-08). */
const holdsGoods = (row: Row) =>
  isDueNow(row) && !row.overdue && row.milestone === "BEFORE_DELIVERY";
const isLater = (row: Row) => isPayable(row) && !isDueNow(row);
const urgency = (row: Row) => (isLate(row) ? 0 : holdsGoods(row) ? 1 : 2);

/**
 * What is still to pay in the two parts of the page: due now, the late ones first and then what goods wait for, and what
 * is not due yet; within each by due day (none last) and number.
 */
export function owingRows<T extends Row>(rows: readonly T[]): { due: T[]; later: T[] } {
  const sorted = [...rows].sort(
    (a, b) =>
      urgency(a) - urgency(b) ||
      (a.dueDate ?? "9999-12-31").localeCompare(b.dueDate ?? "9999-12-31") ||
      a.seq - b.seq,
  );
  return { due: sorted.filter(isDueNow), later: sorted.filter(isLater) };
}

/** The installments of one state that closes them, the latest first. */
export const closedRows = <T extends Pick<Installment, "status" | "paidAt" | "cancelledAt">>(
  rows: readonly T[],
  status: "PAID" | "CANCELLED",
): T[] =>
  rows
    .filter((row) => row.status === status)
    .sort((a, b) =>
      (b.paidAt ?? b.cancelledAt ?? "").localeCompare(a.paidAt ?? a.cancelledAt ?? ""),
    );

interface Sum {
  amount: number;
  count: number;
}

/** What the customer owes, summed over their installments (outstanding amounts). */
export interface PaymentsTotals {
  /** Due now, on-signing installments included. */
  dueNow: Sum;
  /** Of it, past its day. */
  overdue: Sum;
  /** Of that, what is owed on credit, paid after delivery: the only part that holds a new contract back (15 §4.3). */
  overdueCredit: Sum;
  /** Of it, what goods wait for: paid before they may leave (15 BR-07, BR-08). */
  holding: Sum;
  /** Still to come. */
  later: Sum;
  /** The nearest day that has not passed, of what is due now. */
  nextDay: string | null;
}

export function paymentsTotals(rows: readonly Row[]): PaymentsTotals {
  const sum = (of: (row: Row) => boolean): Sum =>
    rows
      .filter(of)
      .reduce(
        (total, row) => ({ amount: total.amount + row.outstanding, count: total.count + 1 }),
        {
          amount: 0,
          count: 0,
        },
      );
  const open = (row: Row) => isDueNow(row) && !row.overdue;
  const [nextDay = null] = rows
    .filter(open)
    .flatMap(({ dueDate }) => dueDate ?? [])
    .sort();
  return {
    dueNow: sum(isDueNow),
    overdue: sum(isLate),
    overdueCredit: sum((row) => isLate(row) && row.milestone === "AFTER_DELIVERY"),
    holding: sum(holdsGoods),
    later: sum(isLater),
    nextDay,
  };
}
