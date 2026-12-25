import { cartonSurchargeLineText } from "@/lib/domain/quote-fees";
import { formatNumber } from "@/lib/format/number";

import { GoodsPicture } from "@/components/storefront/desk/goods-picture";

import { quoteLineName } from "../../card-payloads";

import { cardMoney } from "./slip";

import type { QuoteCardLine } from "../../card-payloads";
import type { QuotePricing } from "../../types";

/** What a line is called: the design, else the product and its variant; the code when nothing else names it. */
export const lineNameOf = (line: QuoteCardLine): string =>
  quoteLineName(line) ||
  line.designName?.trim() ||
  [line.productName?.trim(), line.variantName?.trim()].filter(Boolean).join(", ") ||
  line.sku?.trim() ||
  `Mặt hàng ${line.lineNo}`;

/** "30 thùng (30.000 cái), 1.330 ₫/cái": how much of it, and at what price. */
export function lineTermsOf(line: QuoteCardLine, currency?: string | null): string {
  const pieces = line.units == null ? "" : `${formatNumber(line.units)} cái`;
  const cartons = line.cartons ? `${formatNumber(line.cartons)} thùng` : "";
  const quantity = cartons && pieces ? `${cartons} (${pieces})` : cartons || pieces;
  const price = line.unitPrice == null ? "" : `${cardMoney(line.unitPrice, currency)}/cái`;
  return [quantity, price].filter(Boolean).join(", ");
}

/**
 * The lines of a quote, each with what it comes to beside it. `read`: the quote itself, once it is there, adds the
 * picture of each design and a line's carton surcharge with its reason (pricing plan 2026-12-03 §4).
 */
export function QuoteLines({
  lines,
  currency,
  read,
  pictured = false,
}: {
  lines: readonly QuoteCardLine[];
  currency?: string | null | undefined;
  read?: QuotePricing | undefined;
  pictured?: boolean;
}) {
  return (
    <ul className="border-border-default divide-border-default divide-y border-y tabular-nums">
      {lines.map((line) => {
        const more = read?.lines.find(({ id }) => id === line.id);
        const surcharge = more
          ? cartonSurchargeLineText(more, (amount) => cardMoney(amount, currency))
          : null;
        const name = lineNameOf(line);
        return (
          <li key={line.id} className="flex items-baseline justify-between gap-5 py-2.5">
            {pictured ? (
              <GoodsPicture
                said={[name, line.productName, line.variantName]}
                src={more?.previewUrl}
                sizes="56px"
                className="size-14 shrink-0 self-center rounded-[var(--r-sm)]"
              />
            ) : null}
            <span className="min-w-0 flex-1">
              <span className="text-support block font-semibold text-pretty">{name}</span>
              <span className="text-note text-ink-secondary block">
                {lineTermsOf(line, currency)}
              </span>
              {surcharge ? (
                <span className="text-note text-ink-secondary block">{surcharge}</span>
              ) : null}
              {line.acceptedCartons == null || line.acceptedCartons === line.cartons ? null : (
                <span className="text-note block">
                  Quý khách đã chấp nhận {formatNumber(line.acceptedCartons)} thùng
                </span>
              )}
            </span>
            <span className="text-note shrink-0 font-semibold">
              {line.lineTotal == null ? "Chưa có giá" : cardMoney(line.lineTotal, currency)}
            </span>
          </li>
        );
      })}
    </ul>
  );
}
