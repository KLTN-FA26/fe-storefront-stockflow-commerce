/** Customer wording for the backend final round (2026-12-04). */
export const BACKEND_FINAL_LABELS = {
  contractUpdating: "Hợp đồng đang được cập nhật",
  contractUpdatingHint: "Chờ bản mới",
  scheduleInContract: "Theo hợp đồng",
  mergeAskPending: (number?: string | null) =>
    "Đang chờ yêu cầu gộp" + (number ? " vào " + number : ""),
  supplementInPreparation: "Đơn đang được điều chỉnh",
  returnDestination: (name?: string | null, address?: string | null) =>
    "Gửi hàng về: " + [name, address].filter(Boolean).join(", "),
  awaitingReceipt: "Hàng đang trên đường về kho",
  replyBefore: (date: string) => "Vui lòng trả lời trước " + date,
} as const;
