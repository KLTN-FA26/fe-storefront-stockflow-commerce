"use client";

import { notFound } from "next/navigation";
import { useState, type ReactNode } from "react";

import { QUOTE_SUPPLEMENT_LABELS as S } from "@/constants/quote-supplement";
import { deskColumn } from "@/components/storefront/desk/desk-page";
import { DocketPapers } from "@/components/storefront/desk/docket";
import { cn } from "@/lib/cn";

import { hasErrorCode } from "@/lib/api/describe-error";
import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";
import { hasUnsellableLine } from "@/lib/domain/quote-purchasability";

import {
  describeQuoteError,
  inlineQuoteError,
  isQuoteNotFound,
  isToastedQuoteError,
} from "../errors";
import { allowedQuoteActions, effectiveStatus } from "../lifecycle";
import { useAcceptQuote, useRequestQuoteChanges } from "../mutations";
import { useQuote } from "../queries";
import { quoteSheets } from "../quote-steps";
import { isValidQuoteId } from "../schemas";
import { shownTotals } from "../selectors";
import { amendmentOf, isSupplement, supplementTotals, totalsWords } from "../supplement";

import { QuoteAmendments } from "./quote-amendments";
import { QuoteAcceptDialog } from "./quote-accept-dialog";
import { QuoteAnswerBar } from "./quote-answer-bar";
import { QuoteChangeRequestDialog } from "./quote-change-request-dialog";
import { QuoteCover } from "./quote-cover";
import { QuoteDetailNotices } from "./quote-detail-notices";
import { QuoteHistory } from "./quote-history";
import { QuoteLinesCard } from "./quote-lines";
import { QuoteMergeAskNotice } from "./quote-merge-ask-notice";
import { QuoteNext } from "./quote-next";
import { QuoteSlip } from "./quote-slip";
import { QuoteDetailError, QuoteDetailSkeleton } from "./quote-states";
import { QuoteDelivery, QuoteReasons, QuoteTerms } from "./quote-terms";
import { QuoteUnsellableNotice } from "./quote-unsellable-notice";

import type { Quote } from "../types";

interface QuoteDetailScreenProps {
  quoteId: string;
  /** The papers of the order made from the quote; the orders are another feature's to read. */
  orderPapers?: (orderId: string) => ReactNode;
}

export function QuoteDetailScreen({ quoteId: rawQuoteId, orderPapers }: QuoteDetailScreenProps) {
  const quoteId = rawQuoteId.toLowerCase();
  const { data: quote, isPending, isFetching, error, refetch } = useQuote(quoteId);

  if (!isValidQuoteId(quoteId)) notFound();
  if (isPending) return <QuoteDetailSkeleton />;
  if (isQuoteNotFound(error)) notFound();
  const again = { error, onRetry: () => void refetch(), retrying: isFetching };
  if (!quote) return <QuoteDetailError {...again} />;
  return <QuotePapers quote={quote} again={again} orderPapers={orderPapers} />;
}

/**
 * One quote as the first paper of its order: the cover with the goods it prices, the pocket of the papers still to come
 * (or, once accepted, those of the order made from it), the quote itself, the slip with its total beside it. While it
 * waits for the customer, the bar at the window's lower edge asks for the answer.
 */
function QuotePapers({
  quote,
  again,
  orderPapers,
}: {
  quote: Quote;
  again: { error: unknown; onRetry: () => void; retrying: boolean };
  orderPapers: QuoteDetailScreenProps["orderPapers"];
}) {
  const [asking, setAsking] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const base = useQuote(quote.supplement?.baseQuoteId ?? "");
  const accept = useAcceptQuote();
  const changes = useRequestQuoteChanges();
  const canAnswer = useHasPermission(PERM.quotesApprove);

  const refusedExpired =
    hasErrorCode(accept.error, "QUOTE_EXPIRED") || hasErrorCode(changes.error, "QUOTE_EXPIRED");
  const status = refusedExpired ? "EXPIRED" : effectiveStatus(quote);
  const refusedRevising = hasErrorCode(accept.error, "QUOTE_BEING_REVISED");
  const actions =
    refusedExpired || refusedRevising
      ? { accept: false, requestChanges: false }
      : allowedQuoteActions(quote, { canAnswer });
  const answering = accept.isPending || changes.isPending;
  const unsellable = status === "SENT" && hasUnsellableLine(quote.lines);
  const supplement = isSupplement(quote);
  const change = supplement ? supplementTotals(quote, amendmentOf(base.data, quote.id)) : null;
  const acceptEffect = supplement
    ? S.acceptEffect(quote.supplement?.amendsOrderNumber ?? null)
    : undefined;
  const sheets = quoteSheets(quote, status);
  const orderId = quote.convertedOrder?.orderId;
  const askForChanges = () => {
    changes.reset();
    setAsking(true);
  };

  return (
    <div data-full="">
      <QuoteCover quote={quote} status={status} />
      {orderId && orderPapers ? (
        orderPapers(orderId)
      ) : sheets ? (
        <DocketPapers sheets={sheets} open="quote" />
      ) : null}
      <div
        className={cn(
          deskColumn,
          "grid gap-x-16 gap-y-12 pt-10 pb-20 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start",
        )}
      >
        <div className="min-w-0 space-y-12">
          <QuoteDetailNotices
            {...again}
            expiredRefusal={refusedExpired ? (accept.error ?? changes.error) : null}
            legacy={quote.legacy === true}
          />
          {unsellable ? (
            <QuoteUnsellableNotice
              refusal={
                hasErrorCode(accept.error, "SKU_NOT_SELLABLE")
                  ? describeQuoteError(accept.error)
                  : undefined
              }
              pending={answering}
              onRequestChanges={actions.requestChanges ? askForChanges : undefined}
            />
          ) : null}
          <QuoteMergeAskNotice quote={quote} />
          <QuoteReasons quote={quote} status={status} />
          <QuoteLinesCard quote={quote} ordered={base.data?.lines} markUnsellable={unsellable} />
          <QuoteAmendments quote={quote} />
          <QuoteDelivery quote={quote} answering={actions.accept} />
          <QuoteTerms quote={quote} />
        </div>
        <aside className="min-w-0 space-y-8 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]">
          <QuoteSlip quote={quote} change={change} />
          {actions.accept ? (
            <QuoteNext quote={quote} pending={answering} onRequestChanges={askForChanges} />
          ) : null}
          <QuoteHistory quote={quote} />
        </aside>
      </div>
      {actions.accept ? (
        <QuoteAnswerBar
          total={shownTotals(quote)?.total}
          change={change && totalsWords(change)}
          validUntil={quote.validUntil}
          pending={answering}
          onAccept={() => {
            accept.reset();
            setConfirming(true);
          }}
          onRequestChanges={askForChanges}
        />
      ) : null}
      <QuoteAcceptDialog
        quote={quote}
        open={confirming && actions.accept}
        onOpenChange={setConfirming}
        acceptEffect={acceptEffect}
        pending={accept.isPending}
        error={inlineQuoteError(accept.error)}
        onAccept={() =>
          accept.mutate(
            { quoteId: quote.id, version: quote.version },
            {
              onSuccess: () => setConfirming(false),
              // The quote moved on and was read again: what one agreed to is no longer what stands there.
              onError: (refusal) => {
                if (isToastedQuoteError(refusal)) setConfirming(false);
              },
            },
          )
        }
      />
      <QuoteChangeRequestDialog
        open={asking && actions.requestChanges}
        quoteNumber={quote.quoteNumber}
        onOpenChange={setAsking}
        pending={changes.isPending}
        error={inlineQuoteError(changes.error)}
        onSubmit={(feedback) =>
          changes.mutate(
            { quoteId: quote.id, version: quote.version, feedback },
            { onSuccess: () => setAsking(false) },
          )
        }
      />
    </div>
  );
}
