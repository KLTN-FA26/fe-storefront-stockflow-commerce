/** Customer wording for the backend final round (2026-12-04). */
export const BACKEND_FINAL_LABELS = {
  contractUpdating: "Hợp đồng đang được cập nhật",
  contractUpdatingHint: "Chúng tôi soạn lại hợp đồng rồi gửi bản mới để Quý khách ký.",
  scheduleInContract: "Lịch thanh toán nằm trong hợp đồng, bắt đầu khi hai bên đã ký.",
  mergeAskPending: (number?: string | null) =>
    "Đang chờ yêu cầu gộp" + (number ? " vào " + number : ""),
  supplementInPreparation: "Đơn đang được điều chỉnh",
  awaitingReceipt: "Hàng đang trên đường về kho",
} as const;
