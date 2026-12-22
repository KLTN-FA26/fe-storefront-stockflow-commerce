import { cn } from "@/lib/cn";

import {
  formatRange,
  MARKET_PRICES,
  MARKET_PRICES_READ_ON,
  MARKET_QUANTITIES,
  marketSources,
  shownMarketRows,
  shownRange,
  type MarketPriceRow,
} from "./data/market-prices";
import { QuoteLink } from "./hero-controls";
import { LANDING_ASSETS } from "./data/landing-assets";
import { LandingSection, SectionLead, SectionPlate, SectionTitle } from "./section";

const whole = new Intl.NumberFormat("vi-VN");
const day = new Intl.DateTimeFormat("vi-VN", {
  day: "2-digit",
  month: "2-digit",
  year: "numeric",
  timeZone: "Asia/Ho_Chi_Minh",
});
const th = "text-ink-secondary px-5 py-4 text-sm font-medium";

/**
 * Section 8: what other printers publish, so a buyer can place a quote. Not this company's prices, and said so. A
 * cell shows only with two sources behind it; with no row left the whole section is absent (never an empty table).
 */
export function PriceReference({ rows = MARKET_PRICES }: { rows?: readonly MarketPriceRow[] }) {
  const shown = shownMarketRows(rows);
  if (shown.length === 0) return null;
  const sources = marketSources(rows);
  return (
    <LandingSection
      labelledBy="prices-title"
      className="bg-bg-subtle"
      plate={
        // Sold by the carton: the racks of sealed cartons.
        <SectionPlate src={LANDING_ASSETS.P4.src} position="50% 55%">
          <SectionTitle id="prices-title">Giá thị trường để bạn so</SectionTitle>
        </SectionPlate>
      }
    >
      <div className="grid grid-cols-12 gap-x-6">
        <div className="col-span-4">
          <SectionLead>
            Khoảng giá các nhà in khác công bố trên trang của họ, đọc ngày{" "}
            {day.format(new Date(MARKET_PRICES_READ_ON))}. Đây không phải giá của chúng tôi.
          </SectionLead>
          <SectionLead className="mt-4">
            Giá đơn của bạn do nhân viên Sale báo theo thiết kế và số lượng.
          </SectionLead>
          <QuoteLink className="bg-brand text-ink-inverse hover:bg-brand-hover focus-visible:ring-accent mt-8 inline-flex h-12 items-center rounded-[var(--r-md)] px-6 text-base font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none">
            Yêu cầu báo giá
          </QuoteLink>
        </div>
        <div className="col-span-8">
          <table className="bg-bg-surface w-full border-collapse overflow-hidden rounded-[var(--r-md)]">
            <caption className="sr-only">
              Khoảng giá hàng đã in do các nhà in khác công bố, đồng mỗi cái
            </caption>
            <thead>
              <tr className="border-border-default border-b">
                <th scope="col" className={cn(th, "text-left")}>
                  Hàng đã in, đồng/cái
                </th>
                {MARKET_QUANTITIES.map((quantity) => (
                  <th key={quantity} scope="col" className={cn(th, "text-right")}>
                    {whole.format(quantity)} cái
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {shown.map((row) => (
                <tr key={row.product} className="border-border-default border-b last:border-b-0">
                  <th scope="row" className="px-5 py-4 text-left text-[1.0625rem] font-medium">
                    {row.product}
                  </th>
                  {MARKET_QUANTITIES.map((quantity) => {
                    const cell = shownRange(row, quantity);
                    return (
                      <td
                        key={quantity}
                        className="px-5 py-4 text-right text-[1.0625rem] tabular-nums"
                      >
                        {cell ? (
                          formatRange(cell)
                        ) : (
                          <span className="text-ink-tertiary">
                            <span aria-hidden="true">–</span>
                            <span className="sr-only">chưa đủ hai nguồn công bố</span>
                          </span>
                        )}
                      </td>
                    );
                  })}
                </tr>
              ))}
            </tbody>
          </table>
          <p className="text-ink-tertiary mt-3 text-sm leading-[1.375rem]">
            Dấu – là mức chưa có đủ hai nguồn công bố. Các trang khác nhau về VAT và phí in mẫu.
          </p>
          <details className="text-ink-secondary mt-2 text-sm leading-[1.375rem]">
            <summary className="focus-visible:ring-accent w-fit cursor-pointer rounded-[var(--r-sm)] focus-visible:ring-2 focus-visible:outline-none">
              {sources.length} trang nguồn
            </summary>
            <ul className="mt-2 columns-2 gap-x-6">
              {sources.map((source) => (
                <li key={source} className="truncate">
                  <a
                    href={source}
                    rel="nofollow noopener noreferrer"
                    target="_blank"
                    className="hover:text-accent underline-offset-2 hover:underline"
                  >
                    {new URL(source).hostname.replace(/^www\./, "")}
                  </a>
                </li>
              ))}
            </ul>
          </details>
        </div>
      </div>
    </LandingSection>
  );
}
