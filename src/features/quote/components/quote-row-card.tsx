import { ArrowRight, ChevronRight } from "lucide-react";
import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { FLOW_TEXT } from "@/constants/quote-quote-row-card-text";
import { QUOTE_REQUEST_LABELS as L } from "@/constants/quote-request";
import { QUOTE_SUPPLEMENT_LABELS as S } from "@/constants/quote-supplement";

import { baseQuoteNumberOf } from "@/lib/domain/quote-supplement";
import { daysUntil, formatDate, formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";

import { ToneBadge } from "@/components/storefront/tone-badge";

import { effectiveStatus, quoteListHint } from "../lifecycle";

import { QuoteStatusBadge } from "./quote-states";

import type { QuoteRow } from "../types";

/** "Bản sửa Số 1": a small label and its value, inline. */
function Fact({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <div className="flex min-w-0 gap-1">
      <dt>{label}</dt>
      <dd className="text-ink-secondary tabular-nums">{children}</dd>
    </div>
  );
}

/** A SENT quote this close to its validity's end gets the "Còn N ngày" chip (SF-UX-15). */
export const EXPIRY_WARNING_DAYS = 3;

/** "Còn 2 ngày" / "Hết hạn hôm nay" for a SENT quote within the warning window, else null. */
export function expiryChip(quote: Pick<QuoteRow, "status" | "validUntil">, now = new Date()) {
  if (effectiveStatus(quote, now) !== "SENT") return null;
  const days = daysUntil(quote.validUntil, now);
  if (days < 0 || days > EXPIRY_WARNING_DAYS) return null;
  return days === 0 ? FLOW_TEXT.quoteRowCardText1 : FLOW_TEXT.quoteRowCardText2(days);
}

/** "Ly giấy 12oz · 3 dòng": what is quoted, when the BE says (R5-2 fields are optional). */
function contentsOf(quote: QuoteRow): string | null {
  const parts = [
    quote.firstItemName?.trim() || null,
    quote.lineCount != null ? FLOW_TEXT.quoteRowCardText3(formatNumber(quote.lineCount)) : null,
  ].filter(Boolean);
  return parts.length > 0 ? parts.join(" · ") : null;
}

/**
 * One quote of the list (BE QuoteRowResponse), as one outlined row like an order: number and sent date, what is quoted,
 * revision and validity, what happens next on the left; status, total with VAT (when the BE sends it) and the way in on
 * the right. A SENT quote about to expire says so. The whole row is one link target, apart from the
 * "Xem đơn SO-…" link of a quote turned into an order (UI/UX 27/11, sf-04).
 */
export function QuoteRowCard({ quote, now }: { quote: QuoteRow; now?: Date }) {
  const baseId = quote.baseQuoteId;
  const chip = expiryChip(quote, now);
  const contents = contentsOf(quote);
  const baseNumber = quote.kind === "SUPPLEMENT" ? baseQuoteNumberOf(quote.quoteNumber) : null;
  return (
    <article className="bg-bg-surface border-border-default hover:border-border-strong focus-within:ring-accent relative flex flex-col gap-3 rounded-[var(--r-lg)] border px-[var(--card-pad)] py-3.5 transition-colors focus-within:ring-2 sm:flex-row sm:items-center sm:gap-6">
      <div className="min-w-0 flex-1 space-y-1">
        <p className="flex flex-wrap items-baseline gap-x-2 text-sm">
          <span className="text-ink-primary font-mono font-semibold tabular-nums">
            {quote.quoteNumber}
          </span>
          {quote.sentAt ? (
            <span className="text-ink-tertiary tabular-nums">{formatDate(quote.sentAt)}</span>
          ) : null}
        </p>
        {quote.kind === "SUPPLEMENT" ? (
          <p className="text-ink-primary text-sm font-medium">
            {baseId ? (
              // Above the row's own link, as "Xem đơn" is.
              <Link
                href={STORE_ROUTES.account.quotes.detail(baseId)}
                className="text-accent focus-visible:ring-accent relative z-10 inline-flex min-h-11 items-center rounded-[var(--r-sm)] font-semibold underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none"
              >
                {baseNumber ? S.listOf(baseNumber) : S.supplement}
              </Link>
            ) : baseNumber ? (
              S.listOf(baseNumber)
            ) : (
              S.supplement
            )}
          </p>
        ) : null}
        {quote.projectName ? (
          <p className="text-ink-primary text-sm">
            {L.project}: {quote.projectName}
          </p>
        ) : quote.noProject ? (
          <p className="text-ink-secondary text-sm">{L.oldQuote}</p>
        ) : null}
        {contents ? <p className="text-ink-secondary text-sm break-words">{contents}</p> : null}
        <dl className="text-ink-tertiary flex flex-wrap gap-x-4 gap-y-0.5 text-xs">
          <Fact label={FLOW_TEXT.quoteRowCardText4}>
            {FLOW_TEXT.quoteRowCardText5}
            {quote.revision}
          </Fact>
          {quote.status === "CHANGES_REQUESTED" ? null : (
            <Fact label={FLOW_TEXT.quoteRowCardText6}>{formatDateTime(quote.validUntil)}</Fact>
          )}
        </dl>
        <p className="text-ink-tertiary text-xs">{quoteListHint(quote.status, quote)}</p>
        {quote.convertedOrderId && quote.convertedOrderNumber ? (
          // Above the row's own link (its ::after covers the row), so it opens the order, not the quote.
          <Link
            href={STORE_ROUTES.account.orders.detail(quote.convertedOrderId)}
            className="text-accent focus-visible:ring-accent relative z-10 inline-flex min-h-11 items-center gap-1 rounded-[var(--r-sm)] text-sm font-semibold underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none"
          >
            {FLOW_TEXT.quoteRowCardText7}
            <span className="font-mono tabular-nums">{quote.convertedOrderNumber}</span>
            <ArrowRight aria-hidden className="size-4" />
          </Link>
        ) : null}
      </div>

      <div className="flex shrink-0 items-center justify-between gap-4 sm:justify-end">
        <span className="flex flex-wrap items-center gap-2">
          {chip ? <ToneBadge size="sm" tone="warning" label={chip} /> : null}
          <QuoteStatusBadge status={quote.status} supplement={quote.kind === "SUPPLEMENT"} />
        </span>
        {quote.total != null ? (
          <p className="text-ink-primary min-w-28 text-right text-base font-semibold tabular-nums">
            <span className="sr-only">{FLOW_TEXT.quoteRowCardText8}</span>
            {formatMoney(quote.total)}
          </p>
        ) : null}
        <Link
          href={STORE_ROUTES.account.quotes.detail(quote.id)}
          aria-label={FLOW_TEXT.quoteRowCardText9(quote.quoteNumber)}
          className="text-ink-tertiary hover:text-ink-primary inline-flex size-11 items-center justify-center rounded-[var(--r-md)] after:absolute after:inset-0 after:rounded-[var(--r-lg)] focus-visible:outline-none"
        >
          <ChevronRight className="size-4" aria-hidden />
        </Link>
      </div>
    </article>
  );
}
