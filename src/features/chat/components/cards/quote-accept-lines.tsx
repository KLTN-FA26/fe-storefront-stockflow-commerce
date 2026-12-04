import { cartonSurchargeLineText } from "@/lib/domain/quote-fees";
import { formatNumber } from "@/lib/format/number";

import { LineGoods } from "@/components/storefront/line-goods";

import { quoteLineName } from "../../card-payloads";

import type { QuoteCardLine } from "../../card-payloads";
import type { QuotePricing } from "../../types";

interface QuoteAcceptLinesProps {
  /** The card's lines, accepted as proposed. */
  lines: readonly QuoteCardLine[];
  /** The quote read from the BE: the design's picture, a line's carton surcharge. */
  pricing: QuotePricing | undefined;
  money: (amount: number | null | undefined) => string;
}

/**
 * The acceptance dialog's lines, read only (VC-16): goods by the card's name with the SKU beneath (BE QuoteCards.Line
 * `name`), cartons and pieces, price and total; once the quote is read, the design's picture as on the quote page,
 * and a line's carton surcharge with its reason (pricing plan 2026-12-03 §4).
 */
export function QuoteAcceptLines({ lines, pricing, money }: QuoteAcceptLinesProps) {
  return (
    <ul className="divide-border-default border-border-default divide-y rounded-[var(--r-md)] border">
      {lines.map((line) => {
        // The design's picture and the line's surcharge once the quote is read.
        const read = pricing?.lines.find((candidate) => candidate.id === line.id);
        const surcharge = read ? cartonSurchargeLineText(read, (amount) => money(amount)) : null;
        return (
          <li key={line.id} className="space-y-1.5 p-3">
            <LineGoods
              prefix={`Dòng ${line.lineNo} · `}
              sku={line.sku}
              designName={quoteLineName(line)}
              previewUrl={read?.previewUrl}
              unitsPerCarton={line.unitsPerCarton ?? read?.unitsPerCarton}
            />
            <dl className="text-ink-secondary grid grid-cols-2 gap-x-3 gap-y-0.5 text-sm tabular-nums">
              <dt>Số lượng</dt>
              <dd className="text-ink-primary text-right">
                {line.cartons == null ? "—" : `${formatNumber(line.cartons)} thùng`}
                {line.units == null ? "" : ` = ${formatNumber(line.units)} cái`}
              </dd>
              <dt>Đơn giá / cái</dt>
              <dd className="text-ink-primary text-right">{money(line.unitPrice)}</dd>
              <dt>Thành tiền</dt>
              <dd className="text-ink-primary text-right font-medium">{money(line.lineTotal)}</dd>
            </dl>
            {surcharge ? (
              <p className="text-ink-secondary text-xs tabular-nums">{surcharge}</p>
            ) : null}
          </li>
        );
      })}
    </ul>
  );
}
