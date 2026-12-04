/**
 * The order page's invoices card (owner 04/12): a short label only, no explanation list of when
 * invoices come.
 */
export const ORDER_INVOICES_LABELS = {
  /** No successful delivery yet: nothing to invoice. */
  none: "Chưa có hoá đơn",
  /** Delivered, but the delivery's invoice is not listed yet. */
  issuing: "Đang phát hành",
} as const;
