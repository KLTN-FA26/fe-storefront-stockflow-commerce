import { FEES_HEADING } from "@/constants/quote-fees";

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
  if (fees.length === 0) return null;
  const money = (amount: number) => formatMoney(amount, currency);
  return (
    <div className="border-border-default border-t pt-3">
      <h3 className="text-ink-primary text-sm font-semibold">{FEES_HEADING}</h3>
      <ul className="divide-border-default divide-y">
        {fees.map((fee, index) => {
          const detail = cartonSurchargeFeeText(surchargeOf(fee), money, formatNumber);
          return (
            <li
              key={`${fee.kind ?? "fee"}-${fee.sku ?? ""}-${index}`}
              className="flex items-start justify-between gap-4 py-2 text-sm"
            >
              <div className="min-w-0 space-y-0.5">
                <p className="text-ink-primary">{quoteFeeLabel(fee.kind)}</p>
                {fee.sku ? <p className="text-ink-tertiary font-mono text-xs">{fee.sku}</p> : null}
                {detail ? (
                  <p className="text-ink-secondary text-xs tabular-nums">{detail}</p>
                ) : null}
              </div>
              <div className="shrink-0 text-right tabular-nums">
                <p className="text-ink-primary font-semibold">
                  {fee.amount == null ? "—" : money(fee.amount)}
                </p>
                {fee.taxAmount != null ? (
                  <p className="text-ink-tertiary text-xs">VAT {money(fee.taxAmount)}</p>
                ) : null}
              </div>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
