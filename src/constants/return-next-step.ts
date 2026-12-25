export const RETURN_NEXT_STEP_LABELS = {
  back: "Trả hàng",
  request: "Yêu cầu",
  order: "Đơn",
  sentAt: "Gửi lúc",
  returnTitle: "Gửi hàng về kho",
  returnGoods: "Gửi số hàng được duyệt về kho",
  beforeDate: (date: string) => " trước ngày " + date,
  writeNumber: ", ghi số",
  parcel: "trên thùng hàng.",
  rejected: "Yêu cầu bị từ chối",
  refusedReason: (reason: string) => "Không được hoàn tiền. Lý do: " + reason + ".",
  refused: "Không được hoàn tiền.",
  nothing: "Không có khoản hoàn tiền.",
  partlyReason: (reason: string) =>
    "Một phần hàng bạn gửi về không được hoàn tiền. Lý do: " + reason + ".",
  partly: "Một phần hàng bạn gửi về không được hoàn tiền.",
} as const;
