import { FeeLines } from "@/components/storefront/desk/fee-lines";
import { goodsName } from "@/lib/domain/goods-name";
import { cartonSurchargeFeeText, quoteFeeLabel } from "@/lib/domain/quote-fees";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import type { QuoteFee, QuoteLine } from "../types";
import { ratePercent } from "./quote-rate";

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
  const nameOf = (sku: string | null | undefined) => {
    const line = lines.find((one) => one.sku === sku);
    return line ? goodsName(line) : null;
  };
  return (
    <FeeLines
      fees={fees.map((fee) => ({
        key: fee.id,
        name: quoteFeeLabel(fee.kind),
        about: [nameOf(fee.sku), fee.sku, cartonSurchargeFeeText(fee, formatMoney, formatNumber)],
        amount: fee.amount == null ? "—" : formatMoney(fee.amount),
        tax:
          fee.tax == null
            ? null
            : `Thuế GTGT ${ratePercent(fee.taxRate) ?? ""} ${formatMoney(fee.tax)}`.replace(
                "  ",
                " ",
              ),
      }))}
    />
  );
}
