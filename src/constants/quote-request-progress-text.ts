/**
 * The anchor of one request's progress on the project page, which the chat's quote-request card
 * links to. Per request: a page may show more than one request's section, and ids must be unique.
 */
export const quoteProgressAnchor = (requestId: string) => `quote-progress-${requestId}`;

/** The customer's five steps of a quote request (BE QuoteRequestProgress.forCustomer), by state. */
export const QUOTE_REQUEST_PROGRESS_TEXT = {
  ariaLabel: "Tiến độ yêu cầu báo giá",
  loading: "Đang tải tiến độ báo giá",
  loadFailed: "Chưa tải được tiến độ báo giá.",
  retry: "Thử lại",
  retrying: "Đang thử lại...",
  overdue: "Quá hạn",
  viewQuote: "Xem báo giá",
  /** "từ 15/12/2026 10:00": since when the current step is held. */
  since: (when: string) => `từ ${when}`,
  steps: {
    SALES_REVIEW: { todo: "Sale xem", current: "Sale đang xem", done: "Sale đã xem" },
    /** SALES_REVIEW held by the customer: a design is back with them (returned or not sent). */
    salesReviewCustomer: "Chờ bạn sửa",
    /** SENT current on a quote past its validity (BE: SENT overdue = quote EXPIRED); as the quote pages say. */
    expired: "Hết hiệu lực",
    TECHNICAL_REVIEW: {
      todo: "Duyệt kỹ thuật",
      current: "Đang duyệt kỹ thuật",
      done: "Đã duyệt kỹ thuật",
    },
    PREPARING_QUOTE: {
      todo: "Soạn báo giá",
      current: "Đang soạn báo giá",
      done: "Đã soạn báo giá",
    },
    /** PREPARING_QUOTE phases (HOP-DONG-API 18/12 §7): Sales confirm, then the price is worked out, then written. */
    confirming: "Đang chốt yêu cầu",
    pricing: "Đang tính giá",
    drafting: "Đang soạn báo giá",
    SENT: { todo: "Gửi báo giá", current: "Chờ bạn phản hồi", done: "Đã gửi báo giá" },
    CUSTOMER_ANSWER: { todo: "Phản hồi", current: "Đã phản hồi", done: "Đã phản hồi" },
    accepted: "Đã chấp nhận",
    changesRequested: "Đã yêu cầu sửa",
    unknown: "Đang cập nhật",
  },
} as const;
