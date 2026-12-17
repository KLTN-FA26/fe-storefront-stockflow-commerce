/** The anchor of the progress on the project page; the chat's quote-request card links to it. */
export const QUOTE_PROGRESS_ANCHOR = "quote-progress";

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
    pricing: "Đang tính giá",
    drafting: "Đang soạn báo giá",
    SENT: { todo: "Gửi báo giá", current: "Chờ bạn phản hồi", done: "Đã gửi báo giá" },
    CUSTOMER_ANSWER: { todo: "Phản hồi", current: "Đã phản hồi", done: "Đã phản hồi" },
    accepted: "Đã chấp nhận",
    changesRequested: "Đã yêu cầu sửa",
    unknown: "Đang cập nhật",
  },
} as const;
