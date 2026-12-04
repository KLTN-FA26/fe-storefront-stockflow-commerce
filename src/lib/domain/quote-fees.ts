// The customer's names for a quote's fee lines (kltn-docs 14 BR-17, BR-20; BE QuoteFee.kind), shared by
// the quote page, the chat QUOTE card's acceptance dialog and the order page, so a fee reads the same in
// all three. A CARTON_SURCHARGE line (pricing plan 2026-12-03 §4) also says its price per carton and why.

import { CARTON_SURCHARGE_TEXT, QUOTE_FEE_LABEL } from "@/constants/quote-fees";

export { QUOTE_FEE_LABEL } from "@/constants/quote-fees";

/** A fee kind this FE does not know (newer than this build) reads as "Phí khác". */
export function quoteFeeLabel(kind: string | null | undefined): string {
  return kind && Object.hasOwn(QUOTE_FEE_LABEL, kind)
    ? QUOTE_FEE_LABEL[kind as keyof typeof QUOTE_FEE_LABEL]
    : QUOTE_FEE_LABEL.UNKNOWN;
}

/** The fields a CARTON_SURCHARGE fee carries; every one optional, as an older BE sends none. */
export interface CartonSurchargeFields {
  kind?: string | null | undefined;
  reason?: string | null | undefined;
  cartonSurchargePerCarton?: number | null | undefined;
  cartons?: number | null | undefined;
}

const trimmed = (text: string | null | undefined) => text?.trim() || null;

/**
 * "5.000 ₫/thùng × 12 thùng · Đơn nhỏ dưới 20 thùng" for a CARTON_SURCHARGE fee (amount = per carton ×
 * cartons, BE QuoteResponse.Fee); null for any other fee, or one that does not say its price per carton.
 */
export function cartonSurchargeFeeText(
  fee: CartonSurchargeFields,
  money: (amount: number) => string,
  count: (value: number) => string,
): string | null {
  if (fee.kind !== "CARTON_SURCHARGE" || fee.cartonSurchargePerCarton == null) return null;
  const perCarton = money(fee.cartonSurchargePerCarton);
  const reason = trimmed(fee.reason);
  return fee.cartons == null
    ? CARTON_SURCHARGE_TEXT.perCarton(perCarton, reason)
    : CARTON_SURCHARGE_TEXT.perCartonTimes(perCarton, count(fee.cartons), reason);
}

/** On a quote line: "Phụ phí 5.000 ₫/thùng · <lý do>"; null when the line has no surcharge. */
export function cartonSurchargeLineText(
  line: {
    cartonSurchargePerCarton?: number | null | undefined;
    cartonSurchargeReason?: string | null | undefined;
  },
  money: (amount: number) => string,
): string | null {
  if (line.cartonSurchargePerCarton == null) return null;
  return CARTON_SURCHARGE_TEXT.line(
    money(line.cartonSurchargePerCarton),
    trimmed(line.cartonSurchargeReason),
  );
}

/**
 * Whether the quote charges a shipping fee: a SHIPPING_FEE line above zero. Without one, the acceptance
 * says no shipping fee is charged (UX round 3, K9). A CARTON_SURCHARGE is not shipping: BE FeeKind
 * treats it as part of the goods' price (packing, at the goods line's VAT, Luật 48/2024/QH15 Điều 7.2).
 */
export function chargesShipping(
  fees: readonly { kind?: string | null | undefined; amount?: number | null | undefined }[],
): boolean {
  return fees.some((fee) => fee.kind === "SHIPPING_FEE" && (fee.amount ?? 0) > 0);
}

/** A fee line as the money breakdown shows it: its name, amount and, for a surcharge, how it was made. */
export function quoteBreakdownFees(
  fees: readonly (CartonSurchargeFields & {
    id?: string | null | undefined;
    amount?: number | null | undefined;
  })[],
  money: (amount: number) => string,
  count: (value: number) => string,
) {
  return fees.map((fee, index) => ({
    id: fee.id ?? `${fee.kind ?? "fee"}-${index}`,
    label: quoteFeeLabel(fee.kind),
    amount: fee.amount,
    detail: cartonSurchargeFeeText(fee, money, count),
  }));
}
