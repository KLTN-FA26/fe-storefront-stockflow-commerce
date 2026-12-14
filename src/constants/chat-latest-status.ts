/**
 * The conversation list's "what it waits on" line (BE ChatConversationView.latestStatus: the newest card still OPEN,
 * never a rating survey). Every card kind BE `ChatCardKind` can post has a plain name here (UX round 3, K6).
 */
export const CHAT_LATEST_CARD_KIND: Readonly<Record<string, string>> = {
  QUOTE_REQUEST: "Yêu cầu báo giá",
  QUOTE: "Báo giá",
  CONTRACT: "Hợp đồng",
  PAYMENT_INFO: "Thông tin chuyển khoản",
  PAYMENT_REMINDER: "Nhắc thanh toán",
  SAMPLE_APPROVAL: "Mẫu in",
  INVOICE: "Hoá đơn",
  ORDER_STATUS: "Đơn hàng",
  PRODUCTION_PROGRESS: "Tiến độ sản xuất",
  CANCELLATION_REQUEST: "Yêu cầu huỷ đơn",
  RETURN_REQUEST: "Yêu cầu trả hàng",
  DELIVERY_FAILURE: "Giao hàng không thành công",
  // P7 (16 §4.6 bước 22a): thẻ "Giao thiếu N thùng"
  DELIVERY_SHORTFALL: "Giao thiếu",
};

export const CHAT_LATEST_STATUS_LABELS = {
  /** A card kind the FE does not know yet. */
  unknownKind: "Chứng từ",
  /** A status the FE has no word for: the card is OPEN, so it waits on someone. */
  waiting: "Đang chờ xử lý",
  /** SAMPLE_APPROVAL payload status. */
  sample: {
    WAITING: "Chờ bạn duyệt",
    APPROVED: "Đã duyệt",
    REPRINT_REQUESTED: "Đã yêu cầu in lại",
  } as Readonly<Record<string, string>>,
} as const;
