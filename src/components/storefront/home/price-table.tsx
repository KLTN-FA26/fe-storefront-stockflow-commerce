import { cn } from "@/lib/cn";

import {
  formatRange,
  MARKET_QUANTITIES,
  marketSources,
  shownMarketRows,
  shownRange,
  type MarketPriceRow,
} from "./data/market-prices";
import { focusRing } from "./section";

const whole = new Intl.NumberFormat("vi-VN");

/** Two pages of one printer are two sources: named by more than their site. */
const pageName = (source: string) =>
  decodeURI(source)
    .replace(/^https?:\/\/(www\.)?/, "")
    .replace(/\/$/, "");

/** Every range of the price section at once, and the pages they were read on. */
export function PriceTable({ rows, readOn }: { rows: readonly MarketPriceRow[]; readOn: string }) {
  const sources = marketSources(rows);
  const cell = "py-3.5 pl-6";
  return (
    <div className="mx-auto w-full max-w-[var(--page-w)] px-10 py-12">
      <table className="w-full border-collapse text-[1.0625rem]">
        <caption className="pb-4 text-left text-xl font-semibold">
          Giá sản phẩm đã in do các nhà in khác công bố (đồng/cái), khảo sát ngày {readOn}
        </caption>
        <thead>
          <tr className="border-stock-ink border-b-2">
            <th scope="col" className="py-3 text-left font-semibold">
              Loại sản phẩm
            </th>
            {MARKET_QUANTITIES.map((quantity) => (
              <th key={quantity} scope="col" className={cn(cell, "text-right font-semibold")}>
                {whole.format(quantity)} cái
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {shownMarketRows(rows).map((row) => (
            <tr key={row.product} className="border-stock-ink/20 border-b">
              <th scope="row" className="py-3.5 text-left font-medium">
                {row.product}
              </th>
              {MARKET_QUANTITIES.map((quantity) => {
                const range = shownRange(row, quantity);
                return (
                  <td key={quantity} className={cn(cell, "text-right tabular-nums")}>
                    {range ? formatRange(range) : <span className="opacity-75">chưa có</span>}
                  </td>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
      <p className="mt-5 max-w-[52rem] text-base leading-7">
        “Chưa có”: chưa đủ hai nhà in công bố giá ở mức số lượng này. Số nhà in ở mỗi mức khác nhau
        nên khoảng giá có thể không giảm khi số lượng tăng. Mỗi nhà in có cách tính thuế GTGT và phí
        in mẫu khác nhau.
      </p>
      <h3 className="mt-8 text-base font-semibold">{sources.length} nguồn tham khảo</h3>
      <ul className="mt-2 columns-2 gap-x-10 text-base leading-8">
        {sources.map((source) => (
          <li key={source} className="truncate">
            <a
              href={source}
              rel="nofollow noopener noreferrer"
              target="_blank"
              className={cn("underline-offset-4 hover:underline", focusRing)}
            >
              {pageName(source)}
            </a>
          </li>
        ))}
      </ul>
    </div>
  );
}
