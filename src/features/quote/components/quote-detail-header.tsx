"use client";

import { ArrowRight, ChevronLeft, MessageCircle } from "lucide-react";
import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { FLOW_TEXT } from "@/constants/quote-quote-detail-header-text";
import { QUOTE_REQUEST_LABELS as L } from "@/constants/quote-request";
import { QUOTE_SUPPLEMENT_LABELS as S } from "@/constants/quote-supplement";

import { daysLeftText, formatDateTime } from "@/lib/format/date";

import { Button } from "@/components/ui/button";

import { quoteStatusHint, supplementStatusHint } from "../lifecycle";
import { isSupplement } from "../supplement";

import { QuoteDocumentButton } from "./quote-document-button";
import { QuoteStatusBadge } from "./quote-states";

import type { Quote } from "../types";

function BackToQuotes() {
  return (
    <Link
      href={STORE_ROUTES.account.quotes.list}
      className="text-ink-secondary hover:text-ink-primary focus-visible:ring-accent -ml-2 inline-flex min-h-11 items-center rounded-full px-2 text-sm font-medium focus-visible:ring-2 focus-visible:outline-none"
    >
      <ChevronLeft aria-hidden className="mr-1 size-4" />
      {FLOW_TEXT.quoteDetailHeaderText1}
    </Link>
  );
}

function ValidityHint({ validUntil }: { validUntil: string }) {
  const left = daysLeftText(validUntil);
  return (
    <p className="text-ink-primary text-sm font-medium tabular-nums">
      {FLOW_TEXT.quoteDetailHeaderText2}
      {formatDateTime(validUntil)}
      {left ? <span className="text-warning-ink"> ({left})</span> : null}
    </p>
  );
}
export function QuoteDetailHeader({ quote, status }: { quote: Quote; status: Quote["status"] }) {
  const supplement = isSupplement(quote);
  const orderNumber = quote.supplement?.amendsOrderNumber ?? null;
  return (
    <div className="border-border-default border-b pb-3.5">
      <BackToQuotes />
      <div className="mt-1 flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0 space-y-1">
          <div className="flex flex-wrap items-center gap-2">
            <h1 className="font-display text-ink-primary text-xl font-bold sm:text-2xl">
              {supplement ? S.title : FLOW_TEXT.quoteDetailHeaderText3}{" "}
              <span className="font-mono tabular-nums">{quote.quoteNumber}</span>
            </h1>
            <QuoteStatusBadge
              status={status}
              supplement={supplement}
              revising={quote.revising === true && quote.revisionCause === "SALES_WITHDRAWN"}
            />
          </div>
          {supplement ? (
            <p className="text-ink-primary text-sm font-medium">
              {S.forOrder(orderNumber)}
              {quote.supplement?.baseQuoteId ? (
                <>
                  {" · "}
                  <Link
                    href={STORE_ROUTES.account.quotes.detail(quote.supplement.baseQuoteId)}
                    className="text-accent font-semibold underline-offset-4 hover:underline"
                  >
                    {S.baseQuote} {quote.supplement?.baseQuoteNumber ?? ""}
                  </Link>
                </>
              ) : null}
            </p>
          ) : null}
          {quote.projectName ? (
            <p className="text-ink-primary text-sm">
              {L.project}: {quote.projectName}
            </p>
          ) : quote.noProject ? (
            <p className="text-ink-secondary text-sm">{L.oldQuote}</p>
          ) : null}
          <p className="text-ink-secondary text-sm">
            {supplement
              ? supplementStatusHint(status, orderNumber)
              : quoteStatusHint(status, quote)}
          </p>
          {quote.revising && quote.revisionCause === "SALES_WITHDRAWN" && quote.revisionNote ? (
            <p className="text-ink-secondary text-sm whitespace-pre-wrap">{quote.revisionNote}</p>
          ) : null}
          {status === "SENT" ? <ValidityHint validUntil={quote.validUntil} /> : null}
        </div>
        <div className="flex flex-wrap items-start gap-2">
          {quote.convertedOrder ? (
            // The order made from it comes first: that is where the customer goes on (sf-05).
            <Button asChild className="min-h-11 rounded-[var(--r-md)] px-4">
              <Link href={STORE_ROUTES.account.orders.detail(quote.convertedOrder.orderId)}>
                {FLOW_TEXT.quoteDetailHeaderText4}{" "}
                <span className="ml-1 font-mono tabular-nums">
                  {quote.convertedOrder.orderNumber}
                </span>
                <ArrowRight aria-hidden className="ml-2 size-4" />
              </Link>
            </Button>
          ) : null}
          <QuoteDocumentButton quoteId={quote.id} quoteNumber={quote.quoteNumber} />
          <Button asChild variant="outline" className="min-h-11 rounded-[var(--r-md)] px-4">
            <Link href={STORE_ROUTES.chat.about("QUOTE", quote.id)}>
              <MessageCircle aria-hidden className="mr-2 size-4" />
              {FLOW_TEXT.quoteDetailHeaderText5}
            </Link>
          </Button>
        </div>
      </div>
    </div>
  );
}
