/** Flow audit 2026-12-03 §6: a supplementary quote (QT-…-BSn) changes an order nobody signed yet. */
export const QUOTE_SUPPLEMENT_LABELS = {
  revisingFor: (number: string) => `Hợp đồng đang được soạn lại theo ${number}`,
  amendedByNumber: (number: string) => `Điều chỉnh theo ${number}`,
  supplement: "Báo giá bổ sung",
  /** CONVERTED on a supplementary quote: it changed an order that already existed, it made none. */
  appliedStatus: "Đã áp dụng vào đơn",
  title: "Báo giá bổ sung",
  forOrder: (orderNumber: string | null | undefined) =>
    orderNumber ? `Báo giá bổ sung cho đơn ${orderNumber}` : "Báo giá bổ sung cho đơn của bạn",
  baseQuote: "Báo giá gốc",
  changes: "Thay đổi trên đơn",
  changeKinds: {
    KEEP: "Giữ nguyên",
    CHANGE: "Đổi",
    ADD: "Thêm mới",
    REMOVE: "Bỏ",
  } as Readonly<Record<string, string>>,
  unknownChange: "Thay đổi",
  before: "Trước",
  after: "Sau",
  cartons: "thùng",
  perPiece: "/ cái",
  plateFeeRemoved: "Phí khuôn của mã này bỏ theo.",
  orderTotal: "Tổng đơn có VAT",
  shippingFee: "Phí vận chuyển",
  totalsUnknown: "Chưa đủ giá",
  acceptTitle: "Chấp nhận báo giá bổ sung",
  acceptEffect: (orderNumber: string | null | undefined) =>
    `Đơn ${orderNumber ?? "của bạn"} sẽ được sửa theo báo giá này.`,
  sentHint: "Chờ bạn trả lời",
  appliedHint: (orderNumber: string | null | undefined) =>
    `Đã áp dụng vào đơn ${orderNumber ?? "của bạn"}`,
  acceptedHint: "Đang cập nhật đơn",
  listOf: (baseNumber: string) => `Bổ sung của ${baseNumber}`,
  amendedTitle: "Đơn đã được sửa",
  amendedBy: (quoteNumber: string) => `Theo báo giá bổ sung ${quoteNumber}`,
  amendedTotals: "Tổng đơn có VAT",
  contractRevising: (revision: number | null | undefined) =>
    revision ? `Đang soạn lại hợp đồng (bản ${revision})` : "Đang soạn lại hợp đồng",
  contractResent: (revision: number | null | undefined) =>
    revision
      ? `Hợp đồng bản ${revision} đã gửi lại để bạn ký.`
      : "Hợp đồng sửa đổi đã gửi lại để bạn ký.",
  openTitle: "Đang có báo giá bổ sung chưa xong",
  openHint: (quoteNumber: string | null | undefined) =>
    `Trả lời ${quoteNumber ?? "báo giá bổ sung"} trước khi ký`,
  viewSupplement: "Xem báo giá bổ sung",
  /**
   * 409 CONTRACT_SUPPLEMENT_IN_PREPARATION (audit round 2 Q3): Sales are drawing up a supplement the
   * customer cannot see yet, so its number is not named; Sales were told and send it or cancel it.
   */
  inPreparation: "Đơn đang được điều chỉnh, chưa ký được.",
} as const;
