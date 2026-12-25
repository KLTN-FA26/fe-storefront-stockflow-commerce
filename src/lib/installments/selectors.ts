import {
  INSTALLMENT_MILESTONE,
  INSTALLMENT_STATUS,
  installmentStatusOf,
  type StatusMeta,
} from "@/lib/domain/status-map";

import type { Installment, InstallmentMilestone, InstallmentStatus } from "./schemas";

/** Labels follow kltn-docs 15 §4.1 (mốc đến hạn); the one table pages and chat cards share. */
export const INSTALLMENT_MILESTONE_LABEL: Readonly<Record<InstallmentMilestone, string>> =
  INSTALLMENT_MILESTONE;

export const INSTALLMENT_STATUS_LABEL: Readonly<Record<InstallmentStatus, string>> =
  Object.fromEntries(
    Object.entries(INSTALLMENT_STATUS).map(([status, meta]) => [status, meta.label]),
  ) as Record<InstallmentStatus, string>;

/**
 * What the customer reads for an installment. Overdue is a flag, not a status (WF-05 fix plan §8):
 * a DUE or PARTIALLY_PAID installment past its due day reads "Quá hạn" in danger.
 */
export function installmentStatusMeta(
  installment: Pick<Installment, "status" | "overdue"> & Partial<Pick<Installment, "dueDate">>,
): StatusMeta {
  return installmentStatusOf(installment.status, installment.overdue, installment.dueDate);
}

/**
 * Whether the customer may be shown how to transfer for it: it still owes money and is not settled.
 * An installment not yet due can be paid early (15 §4.2 step 6), so NOT_DUE counts.
 */
export function isPayable(installment: Pick<Installment, "status" | "outstanding">): boolean {
  return (
    installment.outstanding > 0 &&
    installment.status !== "PAID" &&
    installment.status !== "CANCELLED" &&
    installment.status !== "UNKNOWN"
  );
}

/**
 * Names the BE gives the fee items it opens (English, payment `OrderSettlement`) as the customer reads them. Audit r3 LM-3:
 * when the rest of an order is closed, what the installments before delivery of the batches closed whole still owe above
 * the goods closed - their share of the order's fee lines - moves onto the closure's fee item; that is not a
 * cancellation fee. An unknown name is shown as sent.
 *
 * The BE gives that item one fixed name whatever fee lines the order has, and the installment says nothing of them: an
 * order signed before 18/12/2026 still carries a SHIPPING_FEE line (its share is in the item), a newer one has only plate
 * fees (owner decision 18/12: no shipping fee line). So the name says "phí" without listing kinds - true for both.
 */
const FEE_ITEM_NAMES: Readonly<Record<string, string>> = {
  "Cancellation fee": "Phí hủy đơn",
  // QUYET-DINH C3: the surcharge for moving the delivery address after signing (amount with VAT).
  "Address change fee": "Phụ phí đổi địa điểm giao",
  "Fee for the rest closed": "Phí đóng phần còn lại",
  "Fee lines of the batches closed": "Phí của các đợt giao đã đóng",
  "Fee for the rest closed, with the fee lines of the batches closed":
    "Phí đóng phần còn lại, kèm phí của các đợt giao đã đóng",
};
const CANCELLATION_FEE_NAME = "Cancellation fee";

/** The installment's name as the customer reads it: a BE fee item's name in Vietnamese, any other as sent. */
export function installmentName(name: string): string {
  const trimmed = name.trim();
  return FEE_ITEM_NAMES[trimmed] ?? trimmed;
}

/** The milestones of the fee items the BE opens beside the contract's own installments. */
const FEE_MILESTONES: ReadonlySet<InstallmentMilestone> = new Set<InstallmentMilestone>([
  "CANCELLATION_FEE",
  "FAILED_TRIP_FEE",
  "ADDRESS_CHANGE_FEE",
]);

/**
 * A fee the BE opens as an installment (cancellation, closing the rest, a changed delivery address,
 * a failed trip charged before WF-05 Q-19). Told by its milestone, not by `seq`: the BE numbers fees
 * from 21 (WF-02 FE-7), and "Đợt 21" is no installment the contract lists.
 */
export function isFeeItem(installment: Pick<Installment, "milestone">): boolean {
  return FEE_MILESTONES.has(installment.milestone);
}

/**
 * A fee item told by its number, for a payload that carries no milestone (the chat's PAYMENT_INFO and
 * PAYMENT_REMINDER cards): the BE numbers fee items 21 to 40 (`Installment.FIRST_FEE_SEQ`..`LAST_FEE_SEQ`)
 * and the contract's own installments below that.
 */
export function isFeeSeq(seq: number | null | undefined): boolean {
  return seq != null && seq >= 21 && seq <= 40;
}

/**
 * How the customer refers to one installment in a sentence: "Đợt 1", or a fee item by its own name
 * ("Phí hủy đơn"), its milestone's label when the BE sent none.
 */
export function installmentShortName(
  installment: Pick<Installment, "seq" | "name" | "milestone">,
): string {
  if (!isFeeItem(installment)) {
    const shown = installmentNumber(installment.seq);
    return shown === installment.seq ? `Đợt ${shown}` : `Đợt ${shown} - ${REMAINDER_TEXT.suffix}`;
  }
  return installmentName(installment.name) || INSTALLMENT_MILESTONE_LABEL[installment.milestone];
}

/**
 * The installment's name as the customer reads it: "Đợt 1 · Đặt cọc", a fee item by its name alone. A remainder
 * ("phần còn lại", P8) is numbered as its original; the BE names it after it ("… - phần còn lại").
 */
export function installmentTitle(
  installment: Pick<Installment, "seq" | "name" | "milestone">,
): string {
  if (isFeeItem(installment)) return installmentShortName(installment);
  const name = installmentName(installment.name);
  const seq = installmentNumber(installment.seq);
  if (seq !== installment.seq && !name.includes(REMAINDER_TEXT.suffix)) {
    return name
      ? `Đợt ${seq} · ${name} - ${REMAINDER_TEXT.suffix}`
      : installmentShortName(installment);
  }
  return name ? `Đợt ${seq} · ${name}` : `Đợt ${seq}`;
}

/**
 * P8 (hợp đồng API P8 §A): the BE numbers a remainder 40 + its original's number (`Installment.REMAINDER_SEQ_OFFSET`),
 * after the fee items (21-40). The customer reads the original's number: "Đợt 42" is no installment of the contract.
 * Also for payloads that carry only `seq` (chat transfer cards, bank transfers).
 */
const REMAINDER_SEQ_OFFSET = 40;
export function installmentNumber(seq: number): number {
  return seq > REMAINDER_SEQ_OFFSET ? seq - REMAINDER_SEQ_OFFSET : seq;
}

export const REMAINDER_TEXT = {
  suffix: "phần còn lại",
  noDueDate: "Chưa có hạn",
  waiting: (batchSeq: number | null | undefined) =>
    batchSeq
      ? `Phần tiền của số thùng giao thiếu ở đợt giao ${batchSeq}. Chưa có hạn thanh toán: chỉ đến hạn khi đợt giao ${batchSeq} được giao đủ (giao bù xong).`
      : "Phần tiền của số thùng giao thiếu. Chưa có hạn thanh toán: chỉ đến hạn khi phần thiếu được giao đủ (giao bù xong).",
  hold: "Đến hạn từ ngày chúng tôi ghi nhận giữ hàng chờ Quý khách nhận.",
} as const;

export const isRemainder = (installment: Pick<Installment, "splitRole">) =>
  installment.splitRole === "REMAINDER";

/**
 * Why the installment has (or has not) a due day, or null: a remainder still waiting for the make-up delivery has no
 * due day yet (15 BR-38 — said plainly, not "Chưa có" alone); one made due by Sales keeping the goods for the customer
 * after a failed delivery says so (15 BR-34, TT-6).
 */
export function installmentDueNote(
  installment: Pick<
    Installment,
    "splitRole" | "dueDate" | "status" | "deliveryBatchSeq" | "dueBasis"
  >,
): string | null {
  if (installment.status === "PAID" || installment.status === "CANCELLED") return null;
  if (isRemainder(installment) && !installment.dueDate) {
    return REMAINDER_TEXT.waiting(installment.deliveryBatchSeq);
  }
  return installment.dueBasis === "HOLD_FOR_CUSTOMER" ? REMAINDER_TEXT.hold : null;
}

/**
 * The order's installments with each remainder right after its original: the BE sorts by number, which puts a
 * remainder (41+) after the fee items.
 */
export function withRemaindersAfterOriginals<
  T extends Pick<Installment, "installmentId" | "splitRole" | "parentInstallmentId">,
>(installments: readonly T[]): T[] {
  const ids = new Set(installments.map((row) => row.installmentId));
  const placed = (row: T) =>
    isRemainder(row) && !!row.parentInstallmentId && ids.has(row.parentInstallmentId);
  return installments
    .filter((row) => !placed(row))
    .flatMap((row) => [
      row,
      ...installments.filter(
        (child) => placed(child) && child.parentInstallmentId === row.installmentId,
      ),
    ]);
}

/**
 * When one installment falls due, as the customer reads it: a fee item (`CANCELLATION_FEE`) opened by a cancellation or by
 * closing the rest of the order - with what the closed batches still owed carried onto it (audit r3 LM-3) - by the name
 * the BE gave it; any other milestone, or an unknown name, by the milestone's label.
 */
export function installmentMilestoneLabel(
  installment: Pick<Installment, "milestone" | "name">,
): string {
  const name = installment.name.trim();
  if (installment.milestone === "CANCELLATION_FEE" && FEE_ITEM_NAMES[name]) {
    return name === CANCELLATION_FEE_NAME ? "Phí hủy đơn" : "Khoản phải trả khi đóng phần còn lại";
  }
  return INSTALLMENT_MILESTONE_LABEL[installment.milestone];
}

/**
 * The milestone line under an installment's title, or null when it would only repeat the title (a
 * fee item titled "Phí hủy đơn" whose milestone also reads "Phí hủy đơn").
 */
export function installmentMilestoneNote(
  installment: Pick<Installment, "seq" | "name" | "milestone">,
): string | null {
  const label = installmentMilestoneLabel(installment);
  return label === installmentTitle(installment) ? null : label;
}

/**
 * Owed now, the one rule the account to-do strip and the payments page share: payable, and either
 * overdue, DUE (its milestone reached), or paid in part after its milestone was reached. A part
 * payment made before the milestone (paid early) is not due yet.
 */
export function isDueNow(
  installment: Pick<Installment, "status" | "outstanding" | "overdue" | "reachedAt">,
): boolean {
  if (!isPayable(installment)) return false;
  if (installment.overdue || installment.status === "DUE") return true;
  return installment.status === "PARTIALLY_PAID" && installment.reachedAt != null;
}
