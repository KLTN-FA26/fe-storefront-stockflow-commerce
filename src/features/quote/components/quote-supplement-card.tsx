import { ArrowRight } from "lucide-react";

import { QUOTE_SUPPLEMENT_LABELS as S } from "@/constants/quote-supplement";
import { ToneBadge } from "@/components/storefront/tone-badge";
import type { OrderAmendment } from "@/lib/domain/quote-supplement";
import type { SemanticTone } from "@/lib/domain/types";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import { supplementRows, supplementTotals, type SupplementChange } from "../supplement";
import type { Quote } from "../types";
import { QUOTE_CARD } from "./quote-lines";

const CHANGE_TONE: Record<SupplementChange, SemanticTone> = {
  KEEP: "muted",
  CHANGE: "warning",
  ADD: "positive",
  REMOVE: "danger",
  UNKNOWN: "neutral",
};

const cartons = (value: number | null | undefined) =>
  value == null ? "—" : `${formatNumber(value)} ${S.cartons}`;
const price = (value: number | null | undefined) =>
  value == null ? "—" : `${formatMoney(value)} ${S.perPiece}`;
const money = (value: number | null | undefined) => (value == null ? "—" : formatMoney(value));

/** "40 thùng → 50 thùng": the value before and after, or only one when nothing moved. */
function BeforeAfter({ before, after }: { before: string | null; after: string | null }) {
  if (before === null || after === null || before === after) {
    return <span className="tabular-nums">{after ?? before ?? "—"}</span>;
  }
  return (
    <span className="inline-flex flex-wrap items-center gap-1 tabular-nums">
      <span className="text-ink-tertiary line-through">{before}</span>
      <ArrowRight aria-label={S.after} className="size-3.5" />
      <span className="text-ink-primary font-medium">{after}</span>
    </span>
  );
}

/**
 * A supplementary quote read as a change of the order (flow audit §6.7): every line with its change —
 * giữ nguyên, đổi (trước → sau), thêm mới, bỏ — and the order's total with VAT before → after. The shipping
 * fee row shows only on an old supplement that still carries a SHIPPING_FEE line (none since 18/12).
 */
export function QuoteSupplementCard({
  quote,
  applied,
}: {
  quote: Pick<Quote, "lines" | "removals" | "supplement" | "accepted" | "proposed" | "fees">;
  /** The amendment the base quote records once this supplement was applied. */
  applied: OrderAmendment | null;
}) {
  const rows = supplementRows(quote);
  const totals = supplementTotals(quote, applied);
  return (
    <section className={`${QUOTE_CARD} space-y-4`} aria-labelledby="quote-supplement-heading">
      <h2
        id="quote-supplement-heading"
        className="font-display text-ink-primary text-base font-semibold"
      >
        {S.changes}
      </h2>
      <ul className="divide-border-default border-border-default divide-y rounded-[var(--r-md)] border">
        {rows.map((row) => (
          <li key={row.key} className="grid gap-1 p-3 text-sm" data-change={row.change}>
            <div className="flex flex-wrap items-start justify-between gap-2">
              <span className="text-ink-primary min-w-0 font-medium break-words">{row.name}</span>
              <ToneBadge size="sm" tone={CHANGE_TONE[row.change]} label={row.changeLabel} />
            </div>
            <span className="text-ink-tertiary font-mono text-xs break-all">{row.sku}</span>
            <div className="text-ink-secondary flex flex-wrap gap-x-4 gap-y-1">
              <BeforeAfter
                before={row.before ? cartons(row.before.cartons) : null}
                after={row.after ? cartons(row.after.cartons) : null}
              />
              <BeforeAfter
                before={row.before ? price(row.before.unitPrice) : null}
                after={row.after ? price(row.after.unitPrice) : null}
              />
            </div>
            {row.plateFeeRemoved ? (
              <p className="text-ink-tertiary text-xs">{S.plateFeeRemoved}</p>
            ) : null}
          </li>
        ))}
      </ul>
      <dl className="border-border-default grid gap-1.5 border-t pt-3 text-sm">
        {totals.shippingAfter == null ? null : (
          <div className="flex flex-wrap justify-between gap-2">
            <dt className="text-ink-secondary">{S.shippingFee}</dt>
            <dd>
              <BeforeAfter
                before={totals.shippingBefore == null ? null : money(totals.shippingBefore)}
                after={money(totals.shippingAfter)}
              />
            </dd>
          </div>
        )}
        <div className="flex flex-wrap justify-between gap-2">
          <dt className="text-ink-primary font-semibold">{S.orderTotal}</dt>
          <dd className="font-semibold">
            <BeforeAfter
              before={totals.totalBefore == null ? null : money(totals.totalBefore)}
              after={totals.totalAfter == null ? null : money(totals.totalAfter)}
            />
          </dd>
        </div>
        {totals.totalAfter == null ? (
          <p className="text-ink-tertiary text-xs">{S.totalsUnknown}</p>
        ) : null}
      </dl>
    </section>
  );
}

/** On a base quote: the supplements applied to its order, oldest first (§6.6). */
export function QuoteAmendments({ quote }: { quote: Pick<Quote, "supplement"> }) {
  const amendments = quote.supplement?.amendments ?? [];
  if (amendments.length === 0) return null;
  return (
    <section className={`${QUOTE_CARD} space-y-2`} aria-labelledby="quote-amendments-heading">
      <h2
        id="quote-amendments-heading"
        className="font-display text-ink-primary text-base font-semibold"
      >
        {S.amendedTitle}
      </h2>
      <ul className="grid gap-2 text-sm">
        {amendments.map((amendment) => (
          <li key={amendment.supplementQuoteId} className="grid gap-0.5">
            <span className="text-ink-primary">{S.amendedBy(amendment.quoteNumber)}</span>
            <span className="text-ink-secondary">
              {S.amendedTotals}:{" "}
              <BeforeAfter
                before={amendment.totalBefore == null ? null : money(amendment.totalBefore)}
                after={amendment.totalAfter == null ? null : money(amendment.totalAfter)}
              />
            </span>
          </li>
        ))}
      </ul>
    </section>
  );
}
