import { MARKET_PRICES_READ_ON } from "@/constants/market-reference-prices";
import { formatNumber } from "@/lib/format";

import { marketPriceOf } from "../market-price";
import type { CatalogVariantDetail } from "../types";

/**
 * Other printers' published prices for this kind of cup or bag (constants/market-reference-prices.ts), shown so a
 * buyer has a yardstick before asking. Worded as the market's, never as this company's: the order's price is the one
 * Sales quote. Nothing for a variant the table has no row for.
 */
export function MarketReferencePrice({
  variant,
}: {
  variant: Pick<CatalogVariantDetail, "title" | "productName" | "attributes">;
}) {
  const row = marketPriceOf(variant);
  if (!row) return null;
  return (
    <section aria-labelledby="market-price-title" className="space-y-3">
      <h2 id="market-price-title" className="text-ink-primary text-base font-semibold">
        Giá tham khảo thị trường
      </h2>
      <p className="text-ink-secondary text-sm leading-6">
        Giá các nhà in khác công bố cho {row.label.charAt(0).toLowerCase() + row.label.slice(1)} đã
        in logo, đọc ngày {MARKET_PRICES_READ_ON}. Không phải giá của chúng tôi: giá của đơn do Sale
        báo theo thiết kế và số lượng.
      </p>
      <table className="border-border-default w-full overflow-hidden rounded-[var(--r-lg)] border text-sm">
        <caption className="sr-only">Giá tham khảo thị trường của {row.label}</caption>
        <thead className="bg-bg-subtle text-ink-secondary">
          <tr>
            <th scope="col" className="px-3 py-2.5 text-left font-medium">
              Số lượng
            </th>
            <th scope="col" className="px-3 py-2.5 text-left font-medium">
              Giá mỗi cái
            </th>
          </tr>
        </thead>
        <tbody className="divide-border-default bg-bg-surface divide-y">
          {row.tiers.map((tier) => (
            <tr key={tier.quantity}>
              <td className="text-ink-primary px-3 py-2.5 tabular-nums">
                {formatNumber(tier.quantity)} cái
              </td>
              <td className="text-ink-primary px-3 py-2.5 tabular-nums">
                {formatNumber(tier.min)}–{formatNumber(tier.max)} đ
              </td>
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}
