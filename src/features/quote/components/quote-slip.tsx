import { QuoteMoneyBreakdown } from "@/components/storefront/quote-money-breakdown";
import { formatMoney } from "@/lib/format/money";

import { breakdownFees, shownTotals } from "../selectors";
import { totalsDifference, type SupplementTotals } from "../supplement";

import type { Quote } from "../types";
import type { ReactNode } from "react";

function Row({ name, children }: { name: string; children: ReactNode }) {
  return (
    <div className="flex items-baseline justify-between gap-6">
      <dt className="text-ink-secondary">{name}</dt>
      <dd className="text-right">{children}</dd>
    </div>
  );
}

/**
 * The slip beside a quote: what it comes to, broken down as the BE answered it (goods, each fee by its name, tax, total;
 * the accepted figures once accepted, 14 BR-09); of a supplementary quote, also what its order came to before.
 */
export function QuoteSlip({ quote, change }: { quote: Quote; change: SupplementTotals | null }) {
  const totals = shownTotals(quote);
  const { totalBefore = null, shippingBefore = null, shippingAfter = null } = change ?? {};
  const difference = change ? totalsDifference(change) : null;
  return (
    <section
      aria-labelledby="quote-slip-heading"
      data-sheet=""
      className="bg-bg-surface text-ink-primary px-6 pt-5 pb-6 shadow-[var(--sh-leaf)]"
    >
      <h2 id="quote-slip-heading" className="text-sub font-semibold">
        {quote.accepted ? "Tổng đã chấp nhận" : "Tổng báo giá"}
      </h2>
      <QuoteMoneyBreakdown
        subtotal={totals?.subtotal}
        fees={breakdownFees(quote.fees).map(({ id, label, amount }) => ({ id, label, amount }))}
        tax={totals?.tax}
        total={totals?.total}
        money={formatMoney}
        className="border-border-default mt-3 border-t pt-3"
      />
      {totalBefore === null ? null : (
        <dl className="text-note border-border-default mt-5 space-y-1 border-t pt-4 tabular-nums">
          {/* Only an old supplement still carries a shipping fee line (none since 18/12). */}
          {shippingAfter !== null && shippingBefore !== null && shippingBefore !== shippingAfter ? (
            <Row name="Phí vận chuyển trước đó">{formatMoney(shippingBefore)}</Row>
          ) : null}
          <Row name="Tổng đơn trước đó">{formatMoney(totalBefore)}</Row>
          {difference ? (
            <Row name={difference.word}>
              <span className="font-semibold">{formatMoney(difference.amount)}</span>
            </Row>
          ) : null}
        </dl>
      )}
    </section>
  );
}
