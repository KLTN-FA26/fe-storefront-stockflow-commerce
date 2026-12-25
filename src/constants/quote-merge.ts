/**
 * Flow audit 2026-12-03 §4: the customer asks to merge designs into a live quote of the same project
 * and delivery address, waits for Sales, and may take the ask back.
 */
export const QUOTE_MERGE_LABELS = {
  statusUnknown: "Đang cập nhật",
  destination: "Gửi yêu cầu vào",
  separate: "Báo giá riêng",
  mergeInto: (quoteNumber: string | null | undefined) =>
    quoteNumber ? `Gộp vào báo giá ${quoteNumber} đang làm` : "Gộp vào báo giá đang lập cho dự án",
  mergeSupplement: (
    orderNumber: string | null | undefined,
    supplementNumber: string | null | undefined,
  ) =>
    supplementNumber
      ? "Gộp vào báo giá bổ sung " + supplementNumber
      : "Bổ sung cho đơn " + (orderNumber ?? "đang chờ ký"),
  supplementOf: (orderNumber: string | null | undefined) =>
    `Báo giá bổ sung${orderNumber ? ` · ${orderNumber}` : ""}`,
  sentGoesBack: (quoteNumber: string | null | undefined) =>
    `${quoteNumber ?? "Báo giá"} sẽ có bản mới`,
  pendingAskHere: "Cộng vào yêu cầu đang chờ",
  chooseDestination: "Báo giá vừa thay đổi. Hãy chọn lại nơi gửi yêu cầu.",
  approvedOnly: "Chỉ gộp được bản thiết kế đã duyệt. Hãy chọn báo giá riêng cho các bản còn lại.",
  onTarget: "Bản này đã có trên báo giá muốn gộp. Hãy chọn đổi hoặc cộng số thùng.",
  mergeThere: (quoteNumber: string | null | undefined) =>
    `Đang trong báo giá ${quoteNumber ?? "đang làm"}.`,
  mergeThereUnavailable: "Chỉ chọn được báo giá riêng.",
  waiting: (quoteNumber: string | null | undefined) =>
    `Chờ chúng tôi thêm vào ${quoteNumber ?? "báo giá đang làm"}`,
  merged: (quoteNumber: string | null | undefined) =>
    `Đã gộp vào báo giá ${quoteNumber ?? "đang lập"}`,
  declined: "Yêu cầu này không được gộp",
  declinedReason: "Lý do",
  declinedNowRequest: "Yêu cầu đã chuyển thành yêu cầu báo giá riêng.",
  withdrawn: "Quý khách đã rút yêu cầu gộp",
  withdraw: "Rút yêu cầu gộp",
  withdrawTitle: (quoteNumber: string | null | undefined) =>
    `Rút yêu cầu gộp vào ${quoteNumber ?? "báo giá đang làm"}?`,
  withdrawClose: "Đóng yêu cầu",
  withdrawCloseHint: "Bỏ các bản này",
  withdrawSeparate: "Giữ thành yêu cầu báo giá riêng",
  withdrawSeparateHint: "Thành yêu cầu riêng",
  withdrawConfirm: "Rút yêu cầu",
  withdrawCancel: "Hủy",
  withdrawing: "Đang rút…",
  withdrawnToast: "Đã rút yêu cầu gộp",
  notPending: "Yêu cầu gộp không còn chờ.",
  separateTaken:
    "Địa chỉ này đã có một yêu cầu báo giá đang mở. Hãy chọn đóng yêu cầu gộp, rồi thêm bản vào yêu cầu đang mở.",
  targetChanged: (quoteNumber: string | null | undefined) =>
    `Báo giá ${quoteNumber ?? ""} vừa thay đổi. Đã tải lại; hãy xem lại rồi chọn lại nơi gửi.`,
  /** A request's status badge while its merge ask waits, and once merged (project page, chat card). */
  statusWaiting: "Chờ chúng tôi gộp vào báo giá",
  statusMerged: "Đã gộp vào báo giá",
  onQuoteWaiting: "Yêu cầu gộp đang chờ xử lý",
  onQuoteWaitingHint: (count: number) => `${count} bản chờ thêm`,
} as const;

/**
 * Why a live quote takes no merge now (BE MergeTargets, `notMergeableReason` /
 * `QUOTE_MERGE_TARGET_INVALID details.reason`), in the customer's words.
 */
export const NOT_MERGEABLE_REASON_LABELS: Readonly<Record<string, string>> = {
  EXPIRED: "Báo giá đã hết hiệu lực.",
  CANCELLED: "Báo giá đã hủy.",
  ACCEPTED_CONVERT_FIRST: "Quý khách đã chấp nhận báo giá này.",
  CUSTOMER_SIGNED: "Quý khách đã ký hợp đồng của đơn: thêm sản phẩm bây giờ là một đơn mới.",
  SIGNED: "Hợp đồng của đơn đã ký: thêm sản phẩm bây giờ là một đơn mới.",
  ORDER_NOT_DRAFT: "Đơn đã qua bước hợp đồng nên không sửa được nữa.",
  ORDER_CANCELLED: "Đơn của báo giá này đã hủy.",
  OTHER_ADDRESS: "Báo giá giao tới địa chỉ khác.",
  LEGACY: "Báo giá lập trước khi có dự án nên không nhận gộp.",
  SUPPLEMENT: "Đây là báo giá bổ sung: hãy gộp vào báo giá gốc của đơn.",
  SUPPLEMENT_REQUIRED: "Báo giá đã thành đơn: sản phẩm vào báo giá bổ sung của đơn.",
};

export const NOT_MERGEABLE_FALLBACK = "Báo giá này hiện không nhận thêm sản phẩm.";
