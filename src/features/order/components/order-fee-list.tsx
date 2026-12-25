import { FeeLines } from "@/components/storefront/desk/fee-lines";
import { cartonSurchargeFeeText, quoteFeeLabel } from "@/lib/domain/quote-fees";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import type { OrderFee } from "../order-fee-schemas";
import type { Order } from "../types";

/** The fee as the surcharge text reads it: the reason under either name the BE gives it. */
const surchargeOf = (fee: OrderFee) => ({
  kind: fee.kind,
  cartonSurchargePerCarton: fee.cartonSurchargePerCarton,
  cartons: fee.cartons,
  reason: fee.cartonSurchargeReason ?? fee.reason,
});

/**
 * The order's fee lines (BE CustomerOrderDetailResponse.fees): plate fee, shipping fee and, per surcharged
 * SKU, the carton surcharge with its price per carton and reason when the BE sends them (pricing plan
 * 2026-12-03 §4). Named as on the quote. Nothing when the order has no fee.
 */
export function OrderFeeList({
  fees,
  currency,
}: {
  fees: readonly OrderFee[];
  currency: Order["currency"];
}) {
  const money = (amount: number) => formatMoney(amount, currency);
  return (
    <FeeLines
      fees={fees.map((fee, index) => ({
        key: `${fee.kind ?? "fee"}-${fee.sku ?? ""}-${index}`,
        name: quoteFeeLabel(fee.kind),
        about: [fee.sku, cartonSurchargeFeeText(surchargeOf(fee), money, formatNumber)],
        amount: fee.amount == null ? null : money(fee.amount),
        tax: fee.taxAmount == null ? null : `Thuế GTGT ${money(fee.taxAmount)}`,
      }))}
    />
  );
}
