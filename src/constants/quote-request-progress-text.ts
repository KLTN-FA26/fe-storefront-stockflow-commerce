/** How a link named one request on its project's page, before requests had a page of their own. */
const ANCHOR = "quote-progress-";

/** The request an address of that kind names (`#quote-progress-…`, without its sign); null for any other. */
export const requestAtAnchor = (anchor: string): string | null =>
  anchor.startsWith(ANCHOR) ? anchor.slice(ANCHOR.length) || null : null;

/** The customer's five steps of a quote request (BE QuoteRequestProgress.forCustomer), by state. */
export const QUOTE_REQUEST_PROGRESS_TEXT = {
  ariaLabel: "Tiến độ yêu cầu báo giá",
  loading: "Đang tải tiến độ báo giá",
  loadFailed: "Chưa tải được tiến độ báo giá",
  overdue: "Quá hạn",
  /** Under a step the request did not need. */
  skipped: "Không cần bước này",
  viewQuote: "Xem báo giá",
  /** "2/3 bản": how many designs are past the step. */
  counted: (done: string, total: string) => `${done}/${total} bản`,
  /** "từ 15/12/2026 10:00": since when the current step is held. */
  since: (when: string) => `từ ${when}`,
  steps: {
    SALES_REVIEW: {
      todo: "Xem yêu cầu",
      current: "Đang xem yêu cầu",
      done: "Đã xem yêu cầu",
    },
    /** SALES_REVIEW held by the customer: a design is back with them (returned or not sent). */
    salesReviewCustomer: "Chờ Quý khách sửa bản thiết kế",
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
    /** PREPARING_QUOTE phases (HOP-DONG-API 18/12 §7): the request is confirmed, the price worked out, then written. */
    confirming: "Đang chốt yêu cầu",
    pricing: "Đang tính giá",
    drafting: "Đang soạn báo giá",
    SENT: { todo: "Gửi báo giá", current: "Chờ Quý khách trả lời", done: "Đã gửi báo giá" },
    CUSTOMER_ANSWER: {
      todo: "Chốt báo giá",
      current: "Quý khách đã trả lời",
      done: "Quý khách đã trả lời",
    },
    accepted: "Quý khách đã chấp nhận",
    changesRequested: "Quý khách đã yêu cầu sửa",
    unknown: "Đang cập nhật",
  },
} as const;
