/** Customer wording for the backend final round (2026-12-04). */
export const BACKEND_FINAL_LABELS = {
  contractUpdating: "Hợp đồng đang được cập nhật",
  contractUpdatingHint:
    "Công ty đang soạn lại hợp đồng theo yêu cầu/điều chỉnh, bạn sẽ được báo khi có bản mới để ký",
  mergeAskPending: (number?: string | null) =>
    "Bạn đang có yêu cầu gộp thêm hàng vào báo giá" +
    (number ? " " + number : "") +
    "; Sale cần trả lời trước khi ký",
  supplementInPreparation: "Công ty đang điều chỉnh đơn, bạn sẽ ký sau",
  returnDestination: (name?: string | null, address?: string | null) =>
    "Gửi hàng về: " + [name, address].filter(Boolean).join(", "),
  awaitingReceipt: "Hàng đang trên đường về kho",
  replyBefore: (date: string) => "Vui lòng trả lời trước " + date,
} as const;
