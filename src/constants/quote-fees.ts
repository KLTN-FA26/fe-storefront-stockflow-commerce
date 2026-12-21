// The customer's names for a quote's (and its order's) fee lines (kltn-docs 14 BR-17, BR-20; BE FeeKind).
// Text only: the amounts are formatted by the caller.

export const QUOTE_FEE_LABEL = {
  PLATE_FEE: "Phí khuôn / bản in",
  // Only on an old quote or order: since 18/12 the goods price includes delivery.
  SHIPPING_FEE: "Phí vận chuyển",
  // Pricing plan 2026-12-03 §4: a surcharge per carton Sales set on a line (label 18/12: "Phụ phí").
  CARTON_SURCHARGE: "Phụ phí",
  UNKNOWN: "Phí khác",
} as const satisfies Record<string, string>;

/** The heading of a quote's or an order's fee lines. */
export const FEES_HEADING = "Phí";

export const CARTON_SURCHARGE_TEXT = {
  /** "5.000 ₫/thùng × 12 thùng · Đơn nhỏ dưới 20 thùng" */
  perCartonTimes: (perCarton: string, cartons: string, reason: string | null) =>
    `${perCarton}/thùng × ${cartons} thùng${reason ? ` · ${reason}` : ""}`,
  /** "5.000 ₫/thùng · Đơn nhỏ dưới 20 thùng", when the fee does not say its cartons. */
  perCarton: (perCarton: string, reason: string | null) =>
    `${perCarton}/thùng${reason ? ` · ${reason}` : ""}`,
  /** On a line: "Phụ phí 5.000 ₫/thùng · Đơn nhỏ dưới 20 thùng". */
  line: (perCarton: string, reason: string | null) =>
    `Phụ phí ${perCarton}/thùng${reason ? ` · ${reason}` : ""}`,
} as const;
