// The customer's names for a quote's fee lines (kltn-docs 14 BR-17, BR-20; BE QuoteFee.kind), shared by
// the quote page and the chat QUOTE card's acceptance dialog, so the shipping fee reads the same in both.

export const QUOTE_FEE_LABEL = {
  PLATE_FEE: "Phí khuôn / bản in",
  SHIPPING_FEE: "Phí vận chuyển",
  UNKNOWN: "Phí khác",
} as const satisfies Record<string, string>;

/** A fee kind this FE does not know (newer than this build) reads as "Phí khác". */
export function quoteFeeLabel(kind: string | null | undefined): string {
  return kind && Object.hasOwn(QUOTE_FEE_LABEL, kind)
    ? QUOTE_FEE_LABEL[kind as keyof typeof QUOTE_FEE_LABEL]
    : QUOTE_FEE_LABEL.UNKNOWN;
}
