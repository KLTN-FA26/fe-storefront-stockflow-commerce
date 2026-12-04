export const RETURN_NEXT_STEP_LABELS = {
  back: "Trả hàng",
  request: "Yêu cầu",
  order: "Đơn",
  sentAt: "Gửi lúc",
  needHelp: "Nếu cần giải thích thêm, hãy chat với Sale.",
  returnTitle: "Gửi hàng về kho",
  returnGoods: "Gửi số hàng được duyệt về kho",
  beforeDate: (date: string) => " trước ngày " + date,
  writeNumber: ", ghi số",
  parcel: "trên kiện hàng. Quá hạn, yêu cầu sẽ hết hiệu lực.",
  rejected: "Yêu cầu bị từ chối",
  refusedReason: (reason: string) =>
    "Yêu cầu đã được xem xét và không được hoàn tiền. Lý do: " + reason + ".",
  refused: "Yêu cầu đã được xem xét và không được hoàn tiền.",
  nothing: "Yêu cầu đã kết thúc và không có khoản hoàn tiền nào.",
  partlyReason: (reason: string) =>
    "Một phần hàng bạn gửi về không được hoàn tiền. Lý do: " + reason + ".",
  partly: "Một phần hàng bạn gửi về không được hoàn tiền.",
} as const;
