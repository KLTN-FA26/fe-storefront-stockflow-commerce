/**
 * The installment plan of a mock order, shaped like BE payment InstallmentResponse /
 * OrderInstallmentsResponse (kltn-docs 15 §4.1, §5.1). The mock orders still carry the term they
 * were seeded with (PREPAID / DEPOSIT / CREDIT); the plan a signed contract would have for that term
 * is derived from it, and the money that arrived is laid on the installments in order.
 */
import type { MockOrder, MockOrderStatus } from "./orders";

const DAY_MS = 86_400_000;
/** Days an ON_SIGNING installment is given after signing (15 §4.1: "ngày ký + N ngày"). */
const ON_SIGNING_DAYS = 7;

/** The first seeded order is awaiting payment. Shared with its bell reminder. */
export const MOCK_REVIEW_ORDER_ID = "0b7d3c1e-0000-4000-8000-000000000000";

/** No contract was signed: no installments, and the BE answers 404 INSTALLMENT_NOT_FOUND. */
const UNSIGNED = new Set<MockOrderStatus>(["DRAFT", "PENDING_CONTRACT"]);
/** The order is ready to leave: BEFORE_DELIVERY falls due (15 §4.1). */
const READY_OR_LATER = new Set<MockOrderStatus>([
  "READY_TO_FULFILL",
  "IN_FULFILMENT",
  "SHIPPED",
  "DELIVERED",
  "COMPLETED",
]);
/** Delivered: AFTER_DELIVERY falls due. */
const DELIVERED = new Set<MockOrderStatus>(["DELIVERED", "COMPLETED"]);
/** What the money of a part let the order go on to: the day it reached that is the day it was paid. */
const PAID_BY = {
  ON_SIGNING: new Set<MockOrderStatus>(["CONFIRMED"]),
  BEFORE_DELIVERY: new Set<MockOrderStatus>(["READY_TO_FULFILL"]),
  AFTER_DELIVERY: new Set<MockOrderStatus>(),
} as const;

interface PlanPart {
  name: string;
  milestone: "ON_SIGNING" | "BEFORE_DELIVERY" | "AFTER_DELIVERY";
  amount: number;
}

function partsOf(order: MockOrder): PlanPart[] {
  const total = order.totalAmount;
  if (order.paymentTerm === "CREDIT") {
    return [{ name: "Thanh toán sau giao", milestone: "AFTER_DELIVERY", amount: total }];
  }
  if (order.paymentTerm === "DEPOSIT") {
    const deposit = order.depositRequired ?? Math.round(total * 0.3);
    return [
      { name: "Đặt cọc", milestone: "ON_SIGNING", amount: deposit },
      { name: "Thanh toán trước giao", milestone: "BEFORE_DELIVERY", amount: total - deposit },
    ];
  }
  return [{ name: "Thanh toán toàn bộ", milestone: "ON_SIGNING", amount: total }];
}

/** When the order first reached one of the statuses, from its history. */
const reachedAt = (order: MockOrder, statuses: ReadonlySet<MockOrderStatus>) =>
  order.history.find((entry) => statuses.has(entry.status))?.occurredAt;

const isoDay = (ms: number) => new Date(ms).toISOString().slice(0, 10);

/** The orders seeded by their number, as against those seeded one by one, which count from 1 as well. */
const NUMBERED = "0b7d3c1e";

/** The installment's id: the order's id with its first group swapped, unique per order and seq. */
export const mockInstallmentId = (orderId: string, seq: number) => {
  const family = orderId.startsWith(NUMBERED) ? "00" : orderId.slice(0, 2);
  return `1a5e${family}${String(seq).padStart(2, "0")}${orderId.slice(8)}`;
};

export const mockContractNumber = (order: MockOrder) =>
  `HD-${order.orderNumber.replace(/^SO-/, "")}-1`;

/** InstallmentResponse of every installment of the order, or undefined when it has none. */
export function mockInstallmentsOf(order: MockOrder, today = new Date()) {
  if (UNSIGNED.has(order.status)) return undefined;
  if (order.status === "CANCELLED" && order.paidAmount <= 0) return undefined;
  const contractNumber = mockContractNumber(order);
  const deliveredAt = reachedAt(order, DELIVERED);
  const readyAt = reachedAt(order, READY_OR_LATER);
  let unallocated = order.paidAmount;

  return partsOf(order).map((part, index) => {
    const seq = index + 1;
    const paidAmount = Math.min(unallocated, part.amount);
    unallocated -= paidAmount;
    const outstanding = part.amount - paidAmount;
    const reached =
      part.milestone === "ON_SIGNING"
        ? order.placedAt
        : part.milestone === "BEFORE_DELIVERY"
          ? readyAt
          : deliveredAt;
    const dueDays = part.milestone === "AFTER_DELIVERY" ? (order.creditTermDays ?? 30) : undefined;
    const dueMs =
      part.milestone === "ON_SIGNING"
        ? Date.parse(order.placedAt) + ON_SIGNING_DAYS * DAY_MS
        : part.milestone === "AFTER_DELIVERY" && reached
          ? Date.parse(reached) + (dueDays ?? 0) * DAY_MS
          : undefined;
    const status =
      outstanding === 0
        ? "PAID"
        : order.status === "CANCELLED"
          ? "CANCELLED"
          : paidAmount > 0
            ? "PARTIALLY_PAID"
            : reached
              ? "DUE"
              : "NOT_DUE";
    const overdue =
      (status === "DUE" || status === "PARTIALLY_PAID") &&
      dueMs !== undefined &&
      isoDay(dueMs) < isoDay(today.getTime());
    return {
      installmentId: mockInstallmentId(order.orderId, seq),
      contractId: mockInstallmentId(order.orderId, 0),
      contractNumber,
      orderId: order.orderId,
      orderNumber: order.orderNumber,
      customerId: order.customerId,
      seq,
      name: part.name,
      milestone: part.milestone,
      amount: part.amount,
      paidAmount,
      reducedAmount: 0,
      receivedUnderReview:
        order.orderId === MOCK_REVIEW_ORDER_ID &&
        seq === 1 &&
        status !== "PAID" &&
        status !== "CANCELLED"
          ? Math.min(outstanding, 210_000)
          : 0,
      outstanding: status === "CANCELLED" ? 0 : outstanding,
      currency: order.currency,
      ...(dueDays !== undefined ? { dueDays } : {}),
      ...(reached ? { reachedAt: reached } : {}),
      ...(dueMs !== undefined && reached ? { dueDate: isoDay(dueMs) } : {}),
      status,
      overdue,
      ...(status === "PAID"
        ? { paidAt: reachedAt(order, PAID_BY[part.milestone]) ?? order.lastModifiedAt }
        : {}),
      ...(status === "CANCELLED" ? { cancelledAt: order.lastModifiedAt } : {}),
      transferReference: `${contractNumber} DOT${seq}`,
    };
  });
}

/** Sorts after every day there is. */
const NO_DAY = "9";

/**
 * Progress is derived from the same installment book as list and detail responses. The next one is the first by its day
 * among those that fell due; one before delivery has no day and comes last (BE InstallmentService#progress).
 */
export function mockPaymentProgress(order: MockOrder) {
  const rows = (mockInstallmentsOf(order) ?? []).filter((row) => row.status !== "CANCELLED");
  const next = rows
    .filter((row) => row.outstanding > 0 && row.reachedAt)
    .sort((a, b) => (a.dueDate ?? NO_DAY).localeCompare(b.dueDate ?? NO_DAY))[0];
  return {
    installmentsPaid: rows.filter((row) => row.status === "PAID").length,
    installmentsTotal: rows.length,
    nextDueDate: next?.dueDate ?? null,
    nextDueAmount: next?.outstanding ?? null,
  };
}

/** OrderInstallmentsResponse, or undefined when the order has no installments. */
export function mockOrderInstallments(order: MockOrder, today = new Date()) {
  const installments = mockInstallmentsOf(order, today);
  if (!installments) return undefined;
  const live = installments.filter((i) => i.status !== "CANCELLED");
  const total = live.reduce((sum, i) => sum + i.amount, 0);
  const paid = live.reduce((sum, i) => sum + i.paidAmount, 0);
  const outstanding = live.reduce((sum, i) => sum + i.outstanding, 0);
  const owedBefore = (milestone: string) =>
    live.filter((i) => i.milestone === milestone).reduce((sum, i) => sum + i.outstanding, 0);
  return {
    orderId: order.orderId,
    orderNumber: order.orderNumber,
    contractNumber: mockContractNumber(order),
    ...(live.length > 0
      ? { paymentStatus: paid === 0 ? "UNPAID" : outstanding === 0 ? "PAID" : "PARTIALLY_PAID" }
      : {}),
    total,
    paid,
    outstanding,
    onSigningPaid: owedBefore("ON_SIGNING") === 0,
    beforeDeliveryUnpaid: owedBefore("BEFORE_DELIVERY"),
    dueBeforeHandover: owedBefore("ON_SIGNING") + owedBefore("BEFORE_DELIVERY"),
    currency: order.currency,
    installments,
  };
}

/** The shop's account the mock shows (BE CompanyBankProperties). */
export const MOCK_COMPANY_BANK = {
  bankName: "Vietcombank",
  accountNumber: "0071000888999",
  accountName: "CONG TY TNHH STOCKFLOW",
};
