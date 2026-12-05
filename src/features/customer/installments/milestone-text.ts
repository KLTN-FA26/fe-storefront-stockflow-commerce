import type { Installment } from "@/lib/installments";
import { installmentMilestoneNote } from "@/lib/installments";

export function milestoneText(row: Installment): string | null {
  const batch = row.deliveryBatchSeq ? ` đợt ${row.deliveryBatchSeq}` : "";
  switch (row.milestone) {
    case "ON_SIGNING":
      return "Khi ký";
    case "BEFORE_DELIVERY":
      return `Trước giao${batch}`;
    case "AFTER_DELIVERY":
      return `Sau giao${batch}${row.dueDays != null ? ` + ${row.dueDays} ngày` : ""}`;
    case "CANCELLATION_FEE":
      return installmentMilestoneNote(row) ?? "Phí huỷ";
    case "FAILED_TRIP_FEE":
      return "Phí giao thất bại";
    case "ADDRESS_CHANGE_FEE":
      return "Phí đổi địa chỉ";
    default:
      return installmentMilestoneNote(row);
  }
}
