"use client";

import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { QUOTE_SUPPLEMENT_LABELS as S } from "@/constants/quote-supplement";

import { cn } from "@/lib/utils";
import { formatDateTime } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";

import { amendmentContractNotice } from "../amendments";

import type { Contract } from "../contract-schemas";
import type { appliedOrderAmendmentSchema } from "@/lib/domain/order-amendment";
import type { z } from "zod";

type OrderAmendment = z.infer<typeof appliedOrderAmendmentSchema>;

const CARD =
  "rounded-[var(--r-lg)] border border-border-default bg-bg-surface p-[var(--card-pad)] shadow-[var(--card-shadow)]";

function Totals({ amendment, currency }: { amendment: OrderAmendment; currency: string }) {
  const { totalBefore, totalAfter } = amendment;
  if (totalBefore == null && totalAfter == null) return null;
  return (
    <p className="text-ink-secondary text-sm">
      {S.amendedTotals}:{" "}
      <span className="inline-flex flex-wrap items-center gap-1 tabular-nums">
        {totalBefore != null ? (
          <span className="text-ink-tertiary line-through">
            {formatMoney(totalBefore, currency)}
          </span>
        ) : null}
        {totalBefore != null && totalAfter != null ? (
          <ArrowRight aria-label={S.after} className="size-3.5" />
        ) : null}
        {totalAfter != null ? (
          <span className="text-ink-primary font-medium">{formatMoney(totalAfter, currency)}</span>
        ) : null}
      </span>
    </p>
  );
}

/**
 * The supplements applied to the order (flow audit 2026-12-03 §6.6): "Đơn đã được sửa theo
 * QT-…-BSn", the total before → after, and where the contract is — redrawn by Sales, or sent again
 * for signing. Nothing for an order never amended.
 */
export function OrderAmendmentCard({
  amendments,
  contract,
  currency,
}: {
  amendments: readonly OrderAmendment[];
  currency: string;
  /** The order's contract as the customer sees it; null or undefined while none is sent. */
  contract: Contract | null | undefined;
}) {
  const latest = amendments.at(-1);
  if (!latest) return null;
  const notice = amendmentContractNotice(latest, contract);
  return (
    <section className={cn(CARD, "space-y-3")} aria-labelledby="order-amendment-heading">
      <h2
        id="order-amendment-heading"
        className="font-display text-ink-primary text-base font-semibold"
      >
        {S.amendedTitle}
      </h2>
      <ul className="grid gap-2">
        {amendments.map((amendment) => (
          <li key={amendment.supplementQuoteId} className="grid gap-0.5">
            <Link
              href={STORE_ROUTES.account.quotes.detail(amendment.supplementQuoteId)}
              className="text-accent focus-visible:ring-accent inline-flex min-h-11 items-center rounded-sm text-sm font-medium underline-offset-2 hover:underline focus-visible:ring-2 focus-visible:outline-none"
            >
              {S.amendedBy(amendment.supplementNumber)}
            </Link>
            {amendment.appliedAt ? (
              <span className="text-ink-tertiary text-xs tabular-nums">
                {formatDateTime(amendment.appliedAt)}
              </span>
            ) : null}
            <Totals amendment={amendment} currency={currency} />
          </li>
        ))}
      </ul>
      {notice ? (
        <p role="status" className="text-ink-primary text-sm">
          {notice}
        </p>
      ) : null}
    </section>
  );
}
