/**
 * The thread's right panel (desktop) and its collapsible row (phone): what the conversation is about, with each
 * document's current status, and the actions on them. Owner rule 2026-12-04: titles and row labels only, no
 * explanatory sentences.
 */
export const CHAT_THREAD_PANEL_TEXT = {
  title: "Nội dung đang trao đổi",
  /** The phone's collapsed row: the panel's title with how many rows it holds. */
  toggle: (count: number) => `Nội dung đang trao đổi (${count})`,
  empty: "Chưa có",
  /** The desktop panel's fold toggle (tooltip and accessible name). */
  collapse: "Thu gọn",
  expand: "Mở rộng",
  afterSalesOne: "Yêu cầu huỷ / trả hàng cho đơn này",
  afterSalesOf: (label: string) => `Yêu cầu huỷ / trả hàng cho đơn ${label}`,
} as const;

/** The inbox's entries for design projects that have no conversation yet. */
export const CHAT_PROJECT_ENTRY_TEXT = {
  title: (name: string) => `Dự án ${name}`,
  start: "Bắt đầu trao đổi",
} as const;

/**
 * An e-invoice's status as a chat context carries it (BE EInvoiceStatus). Only the two a customer meets: an issued
 * invoice, and one another invoice replaced; any other status shows no badge.
 */
export const CHAT_EINVOICE_STATUS_LABELS = {
  ISSUED: "Đã phát hành",
  REPLACED: "Đã được thay thế",
} as const;
