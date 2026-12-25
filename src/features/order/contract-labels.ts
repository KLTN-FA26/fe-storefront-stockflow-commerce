import { DELIVER_BY_LABEL } from "@/constants/desired-delivery-dates";

import { CONTRACT_STATUS, deliveryBatchStateOf, type StatusMeta } from "@/lib/domain/status-map";
import { installmentStatusMeta, type Installment } from "@/lib/installments";
import { formatDate, formatDateRange } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import type {
  Contract,
  ContractBatch,
  ContractInstallment,
  ContractStatus,
  DeliveryBatchView,
  WindowChangeReason,
} from "./contract-schemas";

/** Stable order-page anchor used by the contract chat card. */
export const CONTRACT_SECTION_ID = "hop-dong";

/** The contract's status in the customer's words (kltn-docs 14 §5.2): the map chat cards read too. */
export const CONTRACT_STATUS_META: Readonly<Record<ContractStatus, StatusMeta>> = CONTRACT_STATUS;

/**
 * Where a contract stands. The BE keeps one status for both: a contract the customer sent back, and one we draw up again
 * because a supplement changed the order. The second is our doing, not something the customer asked for.
 */
export const contractStateMeta = (
  contract: Pick<Contract, "status" | "revisingFor">,
): StatusMeta =>
  contract.status === "CHANGES_REQUESTED" && contract.revisingFor
    ? { label: "Đang soạn lại", tone: "info" }
    : CONTRACT_STATUS_META[contract.status];

/**
 * "15/12 – 20/12/2026"; "Giao chậm nhất 15/12/2026" when both days are the same (kế hoạch 2 §B:
 * Sales set one deadline, delivered any day up to it); "Chưa xác định" without a window. A contract
 * drawn up with a real range still reads as the range.
 */
export function batchWindow(batch: Pick<ContractBatch, "windowStart" | "windowEnd">): string {
  const { windowStart, windowEnd } = batch;
  if (windowStart && windowEnd) {
    return windowStart === windowEnd
      ? DELIVER_BY_LABEL(formatDate(windowEnd))
      : formatDateRange(windowStart, windowEnd);
  }
  const day = windowStart ?? windowEnd;
  return day ? formatDate(day) : "Chưa xác định";
}

/**
 * When an installment is due (14 §4.3 step 12), in the words that follow its number: "khi ký hợp đồng", "trước lần giao
 * 1", "30 ngày sau lần giao 2". What the contract calls it says the same again, except where its milestone is new to us.
 */
export function installmentDue(installment: ContractInstallment): string {
  const { milestone, name, deliveryBatchSeq: seq } = installment;
  const days = installment.dueDays ?? 0;
  switch (milestone) {
    case "ON_SIGNING":
      return days > 0 ? `trong ${days} ngày kể từ khi ký` : "khi ký hợp đồng";
    case "BEFORE_DELIVERY":
      return seq == null ? "trước khi giao hàng" : `trước lần giao ${seq}`;
    case "AFTER_DELIVERY":
      return `${days > 0 ? `${days} ngày ` : ""}sau ${seq == null ? "khi giao hàng" : `lần giao ${seq}`}`;
    default:
      return name;
  }
}

/** Why a delivery window moved (17 BR-28), in the customer's words: the end of "Đã dời từ …". */
const MOVED_BECAUSE: Readonly<Record<WindowChangeReason, string>> = {
  CUSTOMER_REQUEST: " theo đề nghị của Quý khách",
  SELLER_DELAY: " vì chúng tôi giao trễ so với lịch",
  UNKNOWN: "",
};

/** The days of a window that is no longer in force: "từ 22/12 – 23/12/2026", "từ 23/12/2026" for a single deadline. */
function fromDays(start: string | null | undefined, end: string | null | undefined): string {
  if (start && end && start !== end) return ` từ ${formatDateRange(start, end)}`;
  const day = end ?? start;
  return day ? ` từ ${formatDate(day)}` : "";
}

/** What the customer reads for a batch of the schedule in force. */
export interface EffectiveWindow {
  /** The window in force, "15/12 – 20/12/2026". */
  window: string;
  /** Of a batch whose window moved (17 §5.2): the window it was signed with, and why. */
  moved: string | null;
}

export function effectiveWindowOf(view: DeliveryBatchView | undefined): EffectiveWindow | null {
  if (!view || !(view.windowStart || view.windowEnd)) return null;
  const window = batchWindow(view);
  const latest = view.windowChanges.at(-1);
  if (!latest) return { window, moved: null };
  const signedWith = fromDays(view.contractWindowStart, view.contractWindowEnd);
  return { window, moved: `Đã dời${signedWith}${MOVED_BECAUSE[latest.reason]}` };
}

/**
 * Where a batch of the schedule in force stands (E-SF1). None while the BE sends no state (an older BE), nor for one that
 * is simply still to come: its days say so, and "being prepared" would be untrue of an order not paid for yet.
 */
export function batchStateMeta(
  view: Pick<DeliveryBatchView, "state" | "late"> | undefined,
): StatusMeta | null {
  if (!view?.state || (view.state === "AWAITING_STOCK" && !view.late)) return null;
  return deliveryBatchStateOf(view.state, view.late);
}

const LEFT_ALREADY: ReadonlySet<string> = new Set(["IN_DELIVERY", "DELIVERED", "CLOSED"]);

/**
 * The batches whose goods have not left yet, for the delivery sheet: the ones that have are told there as the deliveries
 * they became. A batch the schedule in force does not speak of (an older BE) is still to come.
 */
export function batchesToCome<T extends Pick<ContractBatch, "seq">>(
  batches: readonly T[],
  effective: readonly DeliveryBatchView[] | undefined,
): T[] {
  return batches.filter(({ seq }) => {
    const state = effective?.find((batch) => batch.seq === seq)?.state;
    return !state || !LEFT_ALREADY.has(state);
  });
}

type BatchKey = Pick<DeliveryBatchView, "seq" | "batchId">;
type BatchInstallment = Pick<
  Installment,
  | "deliveryBatchId"
  | "deliveryBatchSeq"
  | "status"
  | "milestone"
  | "outstanding"
  | "dueDate"
  | "currency"
  | "seq"
  | "name"
>;

/** A cancelled installment owes nothing and has nothing to say on the schedule. */
const live = (installment: BatchInstallment) => installment.status !== "CANCELLED";

/**
 * The installments tied to one batch (BS3): by `deliveryBatchId` when both sides carry an id, else by
 * the batch's number, which every BE sends - so the lines stay right on an older BE, or while the
 * schedule in force could not be read.
 */
export function installmentsOfBatch<T extends BatchInstallment>(
  installments: readonly T[],
  batch: BatchKey,
): T[] {
  return installments.filter((installment) => {
    if (!live(installment)) return false;
    if (installment.deliveryBatchId && batch.batchId) {
      return installment.deliveryBatchId === batch.batchId;
    }
    return installment.deliveryBatchSeq != null && installment.deliveryBatchSeq === batch.seq;
  });
}

const settled = (installment: BatchInstallment) =>
  installment.status === "PAID" || installment.outstanding <= 0;

/**
 * What one installment of a batch asks of the customer (E-SF1): one paid after the batch arrives says
 * its due day once the delivery set it - "trả sau khi nhận: hạn ngày 15/01/2027"; any other holds the
 * batch until paid - "trả trước khi nhận đợt này: còn 26.649.000 ₫", or "đã trả".
 */
export function batchInstallmentText(installment: BatchInstallment): string {
  if (installment.milestone === "AFTER_DELIVERY") {
    if (settled(installment)) return "trả sau khi nhận: đã trả";
    return installment.dueDate
      ? `trả sau khi nhận: hạn ngày ${formatDate(installment.dueDate)}`
      : "trả sau khi nhận";
  }
  return `trả trước khi nhận đợt này: ${
    settled(installment)
      ? "đã trả"
      : `còn ${formatMoney(installment.outstanding, installment.currency)}`
  }`;
}

/**
 * Where an installment of the plan stands, under its amount: "Đã thanh toán", "Đến hạn · còn 22.842.000 ₫ · hạn ngày
 * 24/11/2026". What is still owed is named only once a part of it has come in: before that it is the amount above.
 */
export function installmentStanding(
  installment: BatchInstallment & Pick<Installment, "overdue" | "amount">,
): StatusMeta {
  const { label, tone } = installmentStatusMeta(installment);
  if (settled(installment)) return { label, tone };
  const { outstanding, amount, currency, dueDate } = installment;
  return {
    label: [
      label,
      outstanding < amount ? `còn ${formatMoney(outstanding, currency)}` : null,
      dueDate ? `hạn ngày ${formatDate(dueDate)}` : null,
    ]
      .filter(Boolean)
      .join(" · "),
    tone,
  };
}

/** What the plan of the contract does not list and the order asks for all the same: a fee opened since it was signed. */
export function installmentsBesidePlan<T extends BatchInstallment>(
  installments: readonly T[],
  plan: readonly Pick<ContractInstallment, "seq">[],
): T[] {
  return installments.filter(
    (installment) => live(installment) && !plan.some(({ seq }) => seq === installment.seq),
  );
}
