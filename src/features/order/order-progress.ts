import type { OrderDisplayGroup } from "./lifecycle";

/**
 * The order's progress as the B2B process runs (SF-UX-30): contract, first installment, production,
 * delivery, done. Derived from the status group and whether the first installment is paid — the BE
 * order has no per-step timestamps. CANCELLED / RETURNED leave the happy path, and a group newer than
 * this FE has no known place on it: no stepper (null).
 */
export type ProgressStepId = "contract" | "firstPayment" | "production" | "delivery" | "done";
/** `owed`: a step the order has moved past while it is still unpaid (the first installment). */
export type ProgressState = "done" | "current" | "owed" | "todo";
export interface ProgressStep {
  id: ProgressStepId;
  label: string;
  state: ProgressState;
}

const PROGRESS_STEPS: readonly { id: ProgressStepId; label: string }[] = [
  { id: "contract", label: "Hợp đồng" },
  { id: "firstPayment", label: "Thanh toán đợt đầu" },
  { id: "production", label: "Sản xuất" },
  { id: "delivery", label: "Giao hàng" },
  { id: "done", label: "Hoàn tất" },
];

/** Index of the current step per group; COMPLETED and CLOSED are past the last one. */
const CURRENT_STEP: Record<OrderDisplayGroup, number | null> = {
  AWAITING_CONTRACT: 0,
  CONTRACT_UPDATING: 0,
  AWAITING_PAYMENT: 1,
  UNDER_REVIEW: 1,
  CONFIRMED: 2,
  AWAITING_STOCK: 2,
  IN_PRODUCTION: 2,
  PREPARING: 3,
  SHIPPING: 3,
  DELIVERED: 4,
  // The goods reached the customer; a return of them is being decided.
  RETURN_REQUESTED: 4,
  COMPLETED: PROGRESS_STEPS.length,
  CLOSED: PROGRESS_STEPS.length,
  CANCELLED: null,
  RETURNED: null,
  // Goods came back: off the happy path, as RETURNED.
  PARTIALLY_RETURNED: null,
  UNKNOWN: null,
};

/**
 * @param firstInstallmentPaid whether the contract's first installment is paid; null while unknown
 *   (no installments read yet). The payment step is never ticked unless it is known to be paid:
 *   installments before and after delivery may still be owed (shown in the payment card instead).
 */
export function orderProgress(
  group: OrderDisplayGroup,
  firstInstallmentPaid: boolean | null,
): ProgressStep[] | null {
  let current = CURRENT_STEP[group];
  if (current === null) return null;
  // Under review after signing: past payment once the first installment is in.
  if (group === "UNDER_REVIEW" && firstInstallmentPaid) current = 2;
  const completed = group === "COMPLETED" || group === "CLOSED";
  return PROGRESS_STEPS.map((step, index) => {
    let state: ProgressState = index < current! ? "done" : index === current ? "current" : "todo";
    if (step.id === "firstPayment" && state === "done" && !completed && !firstInstallmentPaid) {
      state = "owed";
    }
    const label = step.id === "firstPayment" && state === "done" ? "Đã trả đợt 1" : step.label;
    return { id: step.id, label, state };
  });
}
