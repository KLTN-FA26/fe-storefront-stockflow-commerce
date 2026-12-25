"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { QUOTE_REQUEST_LABELS as L } from "@/constants/quote-request";
import { QUOTE_SUPPLEMENT_LABELS as S } from "@/constants/quote-supplement";
import { DealRow } from "@/components/storefront/desk/deal-row";
import { useSeen } from "@/hooks/use-seen";
import { goodsOfDeal } from "@/lib/domain/goods-count";
import { baseQuoteNumberOf } from "@/lib/domain/quote-supplement";
import { quoteStatusMetaOf } from "@/lib/domain/status-map";
import { daysUntil, formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import { formatNumber } from "@/lib/format/number";
import { useQuoteFace } from "@/lib/orders/face";

import { effectiveStatus, quoteListHint } from "../lifecycle";
import { stepsOfQuote } from "../quote-steps";

import type { QuoteRow as Quote } from "../types";

/** A SENT quote this close to its validity's end says how many days are left (SF-UX-15). */
export const EXPIRY_WARNING_DAYS = 3;

/** "Còn 2 ngày" / "Hết hạn hôm nay" for a SENT quote within the warning window, else null. */
export function expiryChip(quote: Pick<Quote, "status" | "validUntil">, now = new Date()) {
  if (effectiveStatus(quote, now) !== "SENT") return null;
  const days = daysUntil(quote.validUntil, now);
  if (days < 0 || days > EXPIRY_WARNING_DAYS) return null;
  return days === 0 ? "Hết hạn hôm nay" : `Còn ${formatNumber(days)} ngày`;
}

const wayIn =
  "text-note mt-1 inline-flex min-h-8 items-center font-semibold underline underline-offset-4 tabular-nums";

/** The way to what the quote belongs to: the order made from it, or the quote it adds to. */
function Belongs({ quote }: { quote: Quote }) {
  if (quote.convertedOrderId && quote.convertedOrderNumber) {
    return (
      <Link href={STORE_ROUTES.account.orders.detail(quote.convertedOrderId)} className={wayIn}>
        Xem đơn {quote.convertedOrderNumber}
      </Link>
    );
  }
  if (quote.kind !== "SUPPLEMENT") return null;
  const base = baseQuoteNumberOf(quote.quoteNumber);
  const said = base ? S.listOf(base) : S.supplement;
  if (!quote.baseQuoteId) return <span className="text-note">{said}</span>;
  return (
    <Link href={STORE_ROUTES.account.quotes.detail(quote.baseQuoteId)} className={wayIn}>
      {said}
    </Link>
  );
}

/**
 * One quote of the list (BE QuoteRowResponse): the goods it prices, until when, what it comes to with tax, and where it
 * stands on the way to an order. Its picture comes from the quote itself, once the row is near the window.
 */
export function QuoteRow({ quote, now }: { quote: Quote; now?: Date }) {
  const [ref, seen] = useSeen<HTMLElement>();
  const face = useQuoteFace(quote.id, seen);
  const status = effectiveStatus(quote, now);
  const supplement = quote.kind === "SUPPLEMENT";
  const chip = expiryChip(quote, now);
  // An order that was made tells its own way in the list of orders.
  const steps = supplement || quote.convertedOrderNumber ? null : stepsOfQuote(status);
  return (
    <DealRow
      ref={ref}
      href={STORE_ROUTES.account.quotes.detail(quote.id)}
      label={`Xem báo giá ${quote.quoteNumber}`}
      picture={{
        said: [quote.firstItemName, ...(face.data?.said ?? [])],
        src: face.data?.src,
        pending: face.isPending,
      }}
      title={goodsOfDeal(quote.firstItemName, quote.lineCount) ?? `Báo giá ${quote.quoteNumber}`}
      meta={
        <>
          {quote.quoteNumber}
          {quote.sentAt ? ` · ${formatDate(quote.sentAt)}` : null}
          {quote.projectName ? ` · ${L.project}: ${quote.projectName}` : null}
        </>
      }
      extra={<Belongs quote={quote} />}
      steps={steps ?? undefined}
      state={quoteStatusMetaOf(status, quote.kind).label}
      waiting={status === "SENT"}
      note={
        status === "SENT" ? (
          <>
            Hiệu lực đến {formatDate(quote.validUntil)}
            {chip ? <strong className="text-accent font-semibold"> · {chip}</strong> : null}
          </>
        ) : (
          quoteListHint(status, quote)
        )
      }
      amount={quote.total == null ? null : formatMoney(quote.total)}
      settled={quote.revision > 1 ? `Bản sửa số ${formatNumber(quote.revision)}` : null}
    />
  );
}
