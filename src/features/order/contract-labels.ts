import { DELIVER_BY_LABEL } from "@/constants/desired-delivery-dates";

import { CONTRACT_STATUS, deliveryBatchStateOf, type StatusMeta } from "@/lib/domain/status-map";
import {
  INSTALLMENT_MILESTONE_LABEL,
  installmentTitle,
  type Installment,
} from "@/lib/installments";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import type {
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
 * "15/12/2026 – 20/12/2026"; "Giao chậm nhất 15/12/2026" when both days are the same (kế hoạch 2 §B:
 * Sales set one deadline, delivered any day up to it); "Chưa xác định" without a window. A contract
 * drawn up with a real range still reads as the range.
 */
export function batchWindow(batch: Pick<ContractBatch, "windowStart" | "windowEnd">): string {
  const { windowStart, windowEnd } = batch;
  if (windowStart && windowEnd) {
    return windowStart === windowEnd
      ? DELIVER_BY_LABEL(formatDate(windowEnd))
      : `${formatDate(windowStart)} – ${formatDate(windowEnd)}`;
  }
  const day = windowStart ?? windowEnd;
  return day ? formatDate(day) : "Chưa xác định";
}

/**
 * When an installment is due (14 §4.3 step 12): its milestone, the days after it, and the delivery
 * batch it is tied to — "Khi ký hợp đồng", "Trước khi giao hàng · đợt giao 1", "30 ngày sau khi
 * giao hàng · đợt giao 2".
 */
export function installmentDue(installment: ContractInstallment): string {
  const milestone = INSTALLMENT_MILESTONE_LABEL[installment.milestone];
  const days = installment.dueDays ?? 0;
  let when = milestone;
  if (days > 0 && installment.milestone === "ON_SIGNING") when = `Trong ${days} ngày kể từ khi ký`;
  if (days > 0 && installment.milestone === "AFTER_DELIVERY")
    when = `${days} ngày sau khi giao hàng`;
  return installment.deliveryBatchSeq != null
    ? `${when} · đợt giao ${installment.deliveryBatchSeq}`
    : when;
}

/** Why Sales moved a delivery window (17 BR-28), in the customer's words. */
export const WINDOW_CHANGE_REASON_LABEL: Record<WindowChangeReason, string> = {
  CUSTOMER_REQUEST: "Theo đề nghị của quý khách",
  SELLER_DELAY: "Do bên bán giao trễ so với lịch",
  UNKNOWN: "Lịch giao đã được điều chỉnh",
};

/**
 * What the customer reads for a batch whose window Sales moved (17 §5.2: the batch is marked moved,
 * with its original window): the window in force, the contract's, why, and when. Null when it was
 * never moved or when the BE sent no windows to show.
 */
export interface EffectiveWindow {
  /** The window in force, "15/12/2026 – 20/12/2026". */
  window: string;
  moved: boolean;
  /** The window the contract was signed with, when the batch moved. */
  contractWindow?: string;
  reason?: string;
  /** Date of the latest move, "28/11/2026". */
  changedOn?: string;
}

export function effectiveWindowOf(view: DeliveryBatchView | undefined): EffectiveWindow | null {
  if (!view || !(view.windowStart || view.windowEnd)) return null;
  const window = batchWindow(view);
  const latest = view.windowChanges.at(-1);
  if (!latest) return { window, moved: false };
  return {
    window,
    moved: true,
    contractWindow: batchWindow({
      windowStart: view.contractWindowStart,
      windowEnd: view.contractWindowEnd,
    }),
    reason: WINDOW_CHANGE_REASON_LABEL[latest.reason],
    ...(latest.changedAt ? { changedOn: formatDate(latest.changedAt) } : {}),
  };
}

/**
 * The badge of a batch of the schedule in force (E-SF1): Chờ hàng / Sẵn sàng / Đang giao / Đã giao /
 * Đã đóng, or none while the BE sends no state (an older BE).
 */
export function batchStateMeta(
  view: Pick<DeliveryBatchView, "state" | "late"> | undefined,
): StatusMeta | null {
  if (!view?.state) return null;
  return deliveryBatchStateOf(view.state, view.late);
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

/** The installments tied to no batch (a deposit on signing, a fee item): listed once under the schedule. */
export function installmentsOfNoBatch<T extends BatchInstallment>(installments: readonly T[]): T[] {
  return installments.filter(
    (installment) =>
      live(installment) && !installment.deliveryBatchId && installment.deliveryBatchSeq == null,
  );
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

/** An installment tied to no batch, in one line: "Đợt 1 · Đặt cọc: còn 22.842.000 ₫ · hạn ngày 24/11/2026". */
export function unbatchedInstallmentText(installment: BatchInstallment): string {
  const title = installmentTitle(installment);
  if (settled(installment)) return `${title}: đã trả`;
  const owed = `${title}: còn ${formatMoney(installment.outstanding, installment.currency)}`;
  return installment.dueDate ? `${owed} · hạn ngày ${formatDate(installment.dueDate)}` : owed;
}
