/**
 * Chat by deal, option A (owner decisions 2026-12-05): the thread's filter row, the deal tags, "Trả lời" and the
 * composer's chips, and the panel grouped by deal. Owner rule: titles and 1–3 word hints only.
 */
export const CHAT_DEAL_TEXT = {
  filterLabel: "Lọc theo giao dịch",
  all: "Tất cả",
  design: "Thiết kế",
  deal: "Giao dịch",
  /** The menu that holds the deals from four on: "Giao dịch 5". */
  dealsMenu: (count: number) => `Giao dịch ${count}`,
  /** The menu that holds the deal chips the row has no room for: "+2". */
  moreDeals: (count: number) => `+${count}`,
  reply: "Trả lời",
  replyTo: (who: string) => `Trả lời ${who}`,
  tagged: "Gắn:",
  removeTag: "Bỏ gắn",
  cancelReply: "Bỏ trả lời",
  /** A send refused because of its tag: the text stays, the tag is gone, one more click sends it untagged. */
  tagDropped: "Đã bỏ gắn",
  replyDropped: "Đã bỏ trả lời",
  jump: "Xem tin gốc",
  you: "Bạn",
  sales: "Sale",
  file: "Tệp đính kèm",
  takenBack: "Tin nhắn đã thu hồi",
  document: "Chứng từ",
  emptyFilter: "Chưa có tin nhắn",
  other: "Khác",
  /** The panel's rows of a deal. */
  rows: {
    request: "Yêu cầu",
    quote: "Báo giá",
    order: "Đơn hàng",
    noOrder: "Chưa lên đơn",
    contract: "Hợp đồng",
    payment: "Thanh toán",
    shipping: "Giao hàng",
    invoice: "Hoá đơn",
    open: "Xem",
  },
  installments: (paid: number, total: number) => `${paid}/${total} đợt`,
  outstanding: (amount: string) => `còn ${amount}`,
  batches: (delivered: number, total: number) => `${delivered}/${total} lô`,
} as const;
