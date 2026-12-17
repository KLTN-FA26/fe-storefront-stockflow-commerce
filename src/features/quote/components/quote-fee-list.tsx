import { FEES_HEADING } from "@/constants/quote-fees";

import { goodsName } from "@/lib/domain/goods-name";
import { cartonSurchargeFeeText, quoteFeeLabel } from "@/lib/domain/quote-fees";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import type { QuoteFee, QuoteLine } from "../types";
import { ratePercent } from "./quote-tiers";

const money = (amount: number | null | undefined) => (amount == null ? "—" : formatMoney(amount));

function SurchargeNote({ text }: { text: string | null }) {
  return text ? <p className="text-ink-secondary text-xs tabular-nums">{text}</p> : null;
}

/**
 * Fee lines: plate fee when plates must be made for a SKU (new, or made again), shipping (14 BR-17,
 * BR-20), a carton surcharge with its price per carton, cartons and reason (pricing plan 2026-12-03
 * §4). A fee of one SKU is named by that line's design or product (K8), its code below.
 */
export function QuoteFees({
  fees,
  lines = [],
}: {
  fees: readonly QuoteFee[];
  lines?: readonly Pick<QuoteLine, "sku" | "designName" | "productName" | "variantName">[];
}) {
  if (fees.length === 0) return null;
  const nameOf = (sku: string) => {
    const line = lines.find((one) => one.sku === sku);
    return line ? goodsName(line) : null;
  };
  return (
    <div className="border-border-default border-t pt-3">
      <h3 className="text-ink-primary text-sm font-semibold">{FEES_HEADING}</h3>
      <ul className="divide-border-default divide-y">
        {fees.map((fee) => (
          <li key={fee.id} className="flex items-start justify-between gap-4 py-2 text-sm">
            <div className="min-w-0">
              <p className="text-ink-primary">{quoteFeeLabel(fee.kind)}</p>
              {fee.sku && nameOf(fee.sku) ? (
                <p className="text-ink-secondary text-xs">{nameOf(fee.sku)}</p>
              ) : null}
              {fee.sku ? <p className="text-ink-tertiary font-mono text-xs">{fee.sku}</p> : null}
              <SurchargeNote text={cartonSurchargeFeeText(fee, formatMoney, formatNumber)} />
            </div>
            <div className="text-right tabular-nums">
              <p className="text-ink-primary font-medium">{money(fee.amount)}</p>
              {fee.tax != null ? (
                <p className="text-ink-tertiary text-xs">
                  VAT {ratePercent(fee.taxRate)}: {money(fee.tax)}
                </p>
              ) : null}
            </div>
          </li>
        ))}
      </ul>
    </div>
  );
}
