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
  totalsUnknown: "Tổng mới có khi Sale báo đủ giá.",
  acceptTitle: "Chấp nhận báo giá bổ sung",
  acceptEffect: (orderNumber: string | null | undefined) =>
    `Khi bạn chấp nhận, đơn ${orderNumber ?? "của bạn"} được sửa theo báo giá này. Hợp đồng sẽ được Sale soạn lại và gửi bạn ký lại.`,
  sentHint:
    "Báo giá bổ sung đang chờ bạn chấp nhận hoặc yêu cầu sửa. Trong lúc chờ, hợp đồng của đơn chưa ký được.",
  appliedHint: (orderNumber: string | null | undefined) =>
    `Đơn ${orderNumber ?? "của bạn"} đã được sửa theo báo giá bổ sung này. Hợp đồng đang được soạn lại và sẽ gửi bạn ký lại.`,
  acceptedHint: "Bạn đã chấp nhận báo giá bổ sung. Đơn đang được cập nhật.",
  listOf: (baseNumber: string) => `Bổ sung của ${baseNumber}`,
  amendedTitle: "Đơn đã được sửa",
  amendedBy: (quoteNumber: string) => `Theo báo giá bổ sung ${quoteNumber}`,
  amendedTotals: "Tổng đơn có VAT",
  contractRevising: (revision: number | null | undefined) =>
    revision
      ? `Hợp đồng đang được Sale soạn lại (bản ${revision}) và sẽ gửi bạn ký lại.`
      : "Hợp đồng đang được Sale soạn lại và sẽ gửi bạn ký lại.",
  contractResent: (revision: number | null | undefined) =>
    revision
      ? `Hợp đồng bản ${revision} đã gửi lại để bạn ký.`
      : "Hợp đồng sửa đổi đã gửi lại để bạn ký.",
  openTitle: "Đang có báo giá bổ sung chưa xong",
  openHint: (quoteNumber: string | null | undefined) =>
    `Đơn đang có báo giá bổ sung ${quoteNumber ?? ""} chưa xong, nên chưa ký được hợp đồng. Hãy chấp nhận hoặc yêu cầu sửa báo giá bổ sung trước; hợp đồng sẽ được soạn lại theo đó.`,
  viewSupplement: "Xem báo giá bổ sung",
  /**
   * 409 CONTRACT_SUPPLEMENT_IN_PREPARATION (audit round 2 Q3): Sales are drawing up a supplement the
   * customer cannot see yet, so its number is not named; Sales were told and send it or cancel it.
   */
  inPreparation:
    "Sale đang chuẩn bị điều chỉnh cho đơn này nên hợp đồng chưa ký được lúc này. Vui lòng chờ Sale gửi điều chỉnh; cần gấp thì nhắn Sale.",
} as const;
