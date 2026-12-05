/** In-app inbox for the signed-in customer (BE SCRUM-147 / PR #102). */
export const NOTIFICATION_API = {
  inbox: "/notifications/me",
  unreadCount: "/notifications/me/unread-count",
  markRead: (id: string) => `/notifications/me/${encodeURIComponent(id)}/read`,
  markAllRead: "/notifications/me/read-all",
} as const;

/**
 * Inbox categories the storefront treats on their own (BE `*NotificationListener.CATEGORY`):
 * - `printSample`: always opens the samples page, at the round named by `sourceId`
 *   (SampleRoundNotificationListener).
 * - `quote` / `salesContract`: Sales sent a quote (or a supplementary quote) to answer, or the
 *   contract to sign (SalesDocumentNotificationListener, flow audit 2026-12-03 round 3, G1). The BE
 *   links them straight to `/account/quotes/{id}` and `/account/orders/{id}`; a quote's `sourceId`
 *   is the quote, a contract's is the contract (not a page of its own).
 */
export const NOTIFICATION_CATEGORIES = {
  printSample: "PRINT_SAMPLE",
  quote: "QUOTE",
  salesContract: "SALES_CONTRACT",
  paymentReminder: "PAYMENT_REMINDER",
} as const;

export const NOTIFICATION_SEVERITIES = ["INFO", "WARN", "CRITICAL"] as const;

export const NOTIFICATION_CONFIG = {
  pageSize: 10,
  pollIntervalMs: 30_000,
  // BE stores short system links (route + a code + a UUID); anything longer is not one of them.
  maxLinkLength: 2048,
  // Never a storefront destination: the back-office (BE staff notices link there) and the BFF.
  blockedPathPrefixes: ["/admin", "/api"],
} as const;

export const NOTIFICATION_LABELS = {
  title: "Thông báo",
  badge: (count: number) => `${count} thông báo chưa đọc`,
  markAllRead: "Đánh dấu tất cả đã đọc",
  all: "Tất cả",
  unreadOnly: "Chưa đọc",
  loading: "Đang tải thông báo…",
  empty: "Bạn chưa có thông báo nào.",
  emptyUnread: "Bạn đã đọc hết thông báo.",
  error: "Không tải được thông báo.",
  updateError: "Không cập nhật được thông báo.",
  retry: "Thử lại",
  previous: "Mới hơn",
  next: "Cũ hơn",
  page: (page: number, total: number) => `Trang ${page}/${total}`,
  severity: { INFO: "Thông tin", WARN: "Cảnh báo", CRITICAL: "Khẩn cấp" },
  /** The category tag a notice shows above its title; a category not listed shows none. */
  category: {
    PAYMENT_REMINDER: "Thanh toán",
    QUOTE: "Báo giá",
    SALES_CONTRACT: "Hợp đồng",
    PRINT_SAMPLE: "Mẫu in",
  },
} as const;
