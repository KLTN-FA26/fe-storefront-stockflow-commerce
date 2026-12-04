/**
 * Flow audit 2026-12-03 §4: the customer asks to merge designs into a live quote of the same project
 * and delivery address, waits for Sales, and may take the ask back.
 */
export const QUOTE_MERGE_LABELS = {
  statusUnknown: "Đang cập nhật",
  destination: "Gửi yêu cầu vào",
  separate: "Báo giá riêng",
  separateHint: "Mở yêu cầu báo giá mới cho địa chỉ này; Sale lập một báo giá riêng.",
  mergeInto: (quoteNumber: string | null | undefined) =>
    quoteNumber
      ? `Gộp vào báo giá ${quoteNumber} đang làm`
      : "Gộp vào báo giá Sale đang lập cho dự án",
  mergeSupplement: (
    orderNumber: string | null | undefined,
    supplementNumber: string | null | undefined,
  ) =>
    supplementNumber
      ? "Gộp vào báo giá bổ sung " + supplementNumber
      : "Bổ sung cho đơn " + (orderNumber ?? "đang chờ ký"),
  supplementOf: (orderNumber: string | null | undefined) =>
    `Đơn ${orderNumber ?? "của báo giá này"} chưa ký: sản phẩm sẽ vào báo giá bổ sung của đơn, rồi hợp đồng được soạn lại để bạn ký.`,
  sentGoesBack: (quoteNumber: string | null | undefined) =>
    `Báo giá ${quoteNumber ?? "này"} đã gửi cho bạn: khi gộp, báo giá quay về Sale để sửa và gửi lại bản mới. Bạn chưa chấp nhận được bản hiện tại trong lúc chờ.`,
  pendingAskHere:
    "Bạn đang có yêu cầu gộp chờ Sale ở báo giá này: lần này được cộng vào yêu cầu đó.",
  chooseDestination: "Báo giá vừa thay đổi. Hãy chọn lại nơi gửi yêu cầu.",
  approvedOnly: "Chỉ gộp được bản thiết kế đã duyệt. Hãy chọn báo giá riêng cho các bản còn lại.",
  onTarget: "Bản này đã có trên báo giá muốn gộp. Hãy chọn đổi hoặc cộng số thùng.",
  mergeThere: (quoteNumber: string | null | undefined) =>
    `Bản này đang trong báo giá ${quoteNumber ?? "Sale đang lập"}. Chọn "Báo giá riêng", hoặc chọn gộp vào báo giá đó ở mục "Gửi yêu cầu vào".`,
  mergeThereUnavailable:
    "Bản này đang trong một báo giá chưa xong. Báo giá đó hiện không nhận gộp, nên chỉ chọn được báo giá riêng.",
  waiting: (quoteNumber: string | null | undefined) =>
    `Chờ Sale thêm vào ${quoteNumber ?? "báo giá đang làm"}`,
  waitingHint:
    "Sale sẽ thêm các bản này vào báo giá và gửi lại bản mới, hoặc báo lý do nếu không gộp được.",
  merged: (quoteNumber: string | null | undefined) =>
    `Đã gộp vào báo giá ${quoteNumber ?? "Sale đang lập"}`,
  declined: "Sale không gộp yêu cầu này",
  declinedReason: "Lý do",
  declinedNowRequest: "Yêu cầu đã chuyển thành yêu cầu báo giá riêng.",
  withdrawn: "Bạn đã rút yêu cầu gộp",
  withdraw: "Rút yêu cầu gộp",
  withdrawTitle: (quoteNumber: string | null | undefined) =>
    `Rút yêu cầu gộp vào ${quoteNumber ?? "báo giá đang làm"}?`,
  withdrawHint:
    "Nếu báo giá đã quay về Sale để sửa, Sale vẫn gửi lại bản mới; rút yêu cầu không đưa báo giá về như cũ.",
  withdrawClose: "Đóng yêu cầu",
  withdrawCloseHint: "Không gửi các bản này nữa.",
  withdrawSeparate: "Giữ thành yêu cầu báo giá riêng",
  withdrawSeparateHint: "Các bản này thành yêu cầu báo giá riêng cho cùng địa chỉ.",
  withdrawConfirm: "Rút yêu cầu",
  withdrawCancel: "Huỷ",
  withdrawing: "Đang rút…",
  withdrawnToast: "Đã rút yêu cầu gộp",
  notPending:
    "Yêu cầu gộp này không còn chờ Sale (đã gộp, bị từ chối hoặc đã rút). Nếu cần đổi, hãy yêu cầu sửa báo giá.",
  separateTaken:
    "Địa chỉ này đã có một yêu cầu báo giá đang mở. Hãy chọn đóng yêu cầu gộp, rồi thêm bản vào yêu cầu đang mở.",
  targetChanged: (quoteNumber: string | null | undefined) =>
    `Báo giá ${quoteNumber ?? ""} vừa thay đổi. Đã tải lại; hãy xem lại rồi chọn lại nơi gửi.`,
  /** A request's status badge while its merge ask waits, and once merged (project page, chat card). */
  statusWaiting: "Chờ Sale gộp vào báo giá",
  statusMerged: "Đã gộp vào báo giá",
  onQuoteWaiting: "Yêu cầu gộp đang chờ Sale",
  onQuoteWaitingHint: (count: number) =>
    `${count} bản thiết kế bạn xin thêm vào báo giá này. Sale sẽ gửi bản mới có các bản đó.`,
} as const;

/**
 * Why a live quote takes no merge now (BE MergeTargets, `notMergeableReason` /
 * `QUOTE_MERGE_TARGET_INVALID details.reason`), in the customer's words.
 */
export const NOT_MERGEABLE_REASON_LABELS: Readonly<Record<string, string>> = {
  EXPIRED: "Báo giá đã hết hiệu lực.",
  CANCELLED: "Báo giá đã huỷ.",
  ACCEPTED_CONVERT_FIRST:
    "Bạn đã chấp nhận báo giá này. Chờ Sale tạo đơn rồi xin gộp vào báo giá bổ sung, hoặc chọn báo giá riêng.",
  CUSTOMER_SIGNED: "Bạn đã ký hợp đồng của đơn: thêm sản phẩm bây giờ là một đơn mới.",
  SIGNED: "Hợp đồng của đơn đã ký: thêm sản phẩm bây giờ là một đơn mới.",
  ORDER_NOT_DRAFT: "Đơn đã qua bước hợp đồng nên không sửa được nữa.",
  ORDER_CANCELLED: "Đơn của báo giá này đã huỷ.",
  OTHER_ADDRESS: "Báo giá giao tới địa chỉ khác. Mỗi báo giá giao một địa chỉ.",
  LEGACY: "Báo giá lập trước khi có dự án nên không nhận gộp.",
  SUPPLEMENT: "Đây là báo giá bổ sung: hãy gộp vào báo giá gốc của đơn.",
  SUPPLEMENT_REQUIRED: "Báo giá đã thành đơn: sản phẩm vào báo giá bổ sung của đơn.",
};

export const NOT_MERGEABLE_FALLBACK = "Báo giá này hiện không nhận thêm sản phẩm.";
