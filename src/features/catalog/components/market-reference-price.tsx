import { MARKET_PRICES_READ_ON } from "@/constants/market-reference-prices";
import { formatNumber } from "@/lib/format";

import type { MarketReferencePrice as MarketRow } from "@/constants/market-reference-prices";

/**
 * Other printers' published prices for this kind of cup or bag (constants/market-reference-prices.ts), shown so a
 * buyer has a yardstick before asking. Worded as the market's, never as this company's: the order's price is the one
 * the quote says.
 */
export function MarketReferencePrice({ row }: { row: MarketRow }) {
  return (
    <section aria-labelledby="market-price-title">
      <h2 id="market-price-title" className="text-support font-semibold">
        Giá tham khảo thị trường
      </h2>
      <dl className="text-support mt-1 grid grid-cols-[auto_1fr] gap-x-8 gap-y-0.5 tabular-nums">
        {row.tiers.map(({ quantity, min, max }) => (
          <div key={quantity} className="contents">
            <dt>{formatNumber(quantity)} cái</dt>
            <dd className="font-medium">
              {formatNumber(min)} đến {formatNumber(max)} đ mỗi cái
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-note text-ink-secondary mt-1.5 max-w-[42em] text-pretty">
        Giá các nhà in khác công bố cho {row.label.charAt(0).toLowerCase() + row.label.slice(1)} đã
        in logo, đọc ngày {MARKET_PRICES_READ_ON}. Đây không phải giá của chúng tôi.
      </p>
    </section>
  );
}
