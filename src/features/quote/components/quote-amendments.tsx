import { ArrowRight } from "lucide-react";

import { QUOTE_SUPPLEMENT_LABELS as S } from "@/constants/quote-supplement";
import { formatMoney } from "@/lib/format/money";

import type { Quote } from "../types";

const money = (value: number | null | undefined) => (value == null ? null : formatMoney(value));

/** The order's total before and after, or only one of them where nothing moved or the other is not known. */
function BeforeAfter({ before, after }: { before: string | null; after: string | null }) {
  if (before === null || after === null || before === after) {
    return <span className="tabular-nums">{after ?? before ?? "—"}</span>;
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-x-1.5 tabular-nums">
      <s className="text-ink-secondary">{before}</s>
      <ArrowRight aria-label={S.after} className="size-3.5" />
      <span className="font-semibold">{after}</span>
    </span>
  );
}

/** On a base quote: the supplements applied to its order, oldest first (§6.6). */
export function QuoteAmendments({ quote }: { quote: Pick<Quote, "supplement"> }) {
  const amendments = quote.supplement?.amendments ?? [];
  if (amendments.length === 0) return null;
  return (
    <section className="space-y-4" aria-labelledby="quote-amendments-heading">
      <h2 id="quote-amendments-heading" className="text-sub font-semibold">
        {S.amendedTitle}
      </h2>
      <ul className="border-border-default divide-border-default divide-y border-y">
        {amendments.map((amendment) => (
          <li
            key={amendment.supplementQuoteId}
            className="text-support flex flex-wrap items-baseline justify-between gap-x-8 gap-y-1 py-4"
          >
            <span>{S.amendedBy(amendment.quoteNumber)}</span>
            <span>
              <span className="text-ink-secondary">{S.amendedTotals}: </span>
              <BeforeAfter
                before={money(amendment.totalBefore)}
                after={money(amendment.totalAfter)}
              />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
