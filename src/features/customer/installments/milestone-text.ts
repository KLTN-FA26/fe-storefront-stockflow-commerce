import {
  REMAINDER_TEXT,
  installmentMilestoneNote,
  installmentTitle,
  isDueNow,
  isRemainder,
  type Installment,
} from "@/lib/installments";
import { formatDate } from "@/lib/format/date";

/** What an installment is tied to, in two or three words under its name; null where the name says it already. */
export function milestoneText(row: Installment): string | null {
  const text = milestoneOf(row);
  const title = installmentTitle(row).toLocaleLowerCase("vi");
  return text && !title.includes(text.toLocaleLowerCase("vi")) ? text : null;
}

function milestoneOf(row: Installment): string | null {
  const batch = row.deliveryBatchSeq ? ` đợt ${row.deliveryBatchSeq}` : "";
  switch (row.milestone) {
    case "ON_SIGNING":
      return "Khi ký hợp đồng";
    case "BEFORE_DELIVERY":
      return `Trước giao${batch}`;
    case "AFTER_DELIVERY":
      return `Sau giao${batch}${row.dueDays != null ? ` + ${row.dueDays} ngày` : ""}`;
    case "CANCELLATION_FEE":
      return installmentMilestoneNote(row) ?? "Phí hủy";
    case "FAILED_TRIP_FEE":
      return "Phí giao thất bại";
    case "ADDRESS_CHANGE_FEE":
      return "Phí đổi địa chỉ";
    default:
      return installmentMilestoneNote(row);
  }
}

/** The day that goes with its state: the last one to pay, or the one it was paid; what holds it where no day is set. */
export function dayText(row: Installment): string | null {
  if (row.status === "PAID") return row.paidAt ? `Ngày ${formatDate(row.paidAt)}` : null;
  if (row.status === "CANCELLED") return null;
  if (row.dueDate) return `Hạn ${formatDate(row.dueDate)}`;
  if (isRemainder(row)) return REMAINDER_TEXT.noDueDate;
  // 15 §4.1: BEFORE_DELIVERY has no due day; it holds the handover until paid.
  return row.milestone === "BEFORE_DELIVERY" && isDueNow(row) ? "Cần trả để giao hàng" : null;
}
