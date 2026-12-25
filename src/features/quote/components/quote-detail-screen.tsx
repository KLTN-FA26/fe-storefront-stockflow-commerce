"use client";

import { notFound } from "next/navigation";
import { STORE_ROUTES } from "@/constants";
import { DocumentChain } from "@/components/storefront/document-chain";
import { useState } from "react";

import { FLOW_TEXT } from "@/constants/quote-quote-detail-screen-text";
import { QUOTE_SUPPLEMENT_LABELS as S } from "@/constants/quote-supplement";

import { hasErrorCode } from "@/lib/api/describe-error";
import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";
import { hasUnsellableLine } from "@/lib/domain/quote-purchasability";

import { describeQuoteError, inlineQuoteError, isQuoteNotFound } from "../errors";
import { allowedQuoteActions, effectiveStatus } from "../lifecycle";
import { useAcceptQuote, useRequestQuoteChanges } from "../mutations";
import { useQuote } from "../queries";
import { isValidQuoteId } from "../schemas";
import { shownTotals } from "../selectors";
import { amendmentOf, isSupplement } from "../supplement";

import { QuoteAcceptPanel } from "./quote-accept-panel";
import { QuoteActionBar } from "./quote-action-bar";
import { QuoteChangeRequestDialog } from "./quote-change-request-dialog";
import { QuoteDetailHeader } from "./quote-detail-header";
import { QuoteDetailNotices } from "./quote-detail-notices";
import { QuoteLinesCard } from "./quote-lines";
import { QuoteMergeAskNotice } from "./quote-merge-ask-notice";
import { QuoteDetailSkeleton, QuoteLoadError } from "./quote-states";
import { QuoteHistory, QuoteInfoCard, QuoteTotalsCard } from "./quote-summary";
import { QuoteAmendments, QuoteSupplementCard } from "./quote-supplement-card";
import { QuoteUnsellableNotice } from "./quote-unsellable-notice";

export function QuoteDetailScreen({ quoteId: rawQuoteId }: { quoteId: string }) {
  const quoteId = rawQuoteId.toLowerCase();
  const [asking, setAsking] = useState(false);
  const [confirming, setConfirming] = useState(false);
  const { data: quote, isPending, isFetching, error, refetch } = useQuote(quoteId);
  const base = useQuote(quote?.supplement?.baseQuoteId ?? "");
  const accept = useAcceptQuote();
  const changes = useRequestQuoteChanges();
  const canAnswer = useHasPermission(PERM.quotesApprove);

  if (!isValidQuoteId(quoteId)) notFound();
  if (isPending) return <QuoteDetailSkeleton />;
  if (isQuoteNotFound(error)) notFound();
  if (!quote) {
    return (
      <QuoteLoadError
        title={FLOW_TEXT.quoteDetailScreenText1}
        error={error}
        onRetry={() => void refetch()}
        retrying={isFetching}
      />
    );
  }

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
  const orderNumber = quote.supplement?.amendsOrderNumber ?? null;
  const askForChanges = () => {
    changes.reset();
    setAsking(true);
  };

  return (
    <div className="space-y-5">
      <DocumentChain
        steps={[
          {
            label: "Báo giá",
            detail: quote.quoteNumber,
            code: true,
            current: true,
            state: quote.convertedOrder ? "done" : "active",
          },
          {
            label: "Đơn hàng",
            detail: quote.convertedOrder?.orderNumber,
            code: true,
            href: quote.convertedOrder
              ? STORE_ROUTES.account.orders.detail(quote.convertedOrder.orderId)
              : undefined,
          },
          {
            label: "Hợp đồng",
            detail: quote.convertedOrder ? "Xem ở đơn" : undefined,
            state: "todo",
            href: quote.convertedOrder
              ? `${STORE_ROUTES.account.orders.detail(quote.convertedOrder.orderId)}?tab=contract`
              : STORE_ROUTES.account.contracts,
          },
          {
            label: "Thanh toán",
            detail: quote.convertedOrder ? "Xem ở đơn" : undefined,
            state: "todo",
            href: quote.convertedOrder
              ? `${STORE_ROUTES.account.orders.detail(quote.convertedOrder.orderId)}?tab=payments`
              : undefined,
          },
          {
            label: "Hóa đơn",
            detail: quote.convertedOrder ? "Xem ở đơn" : undefined,
            state: "todo",
            href: quote.convertedOrder
              ? `${STORE_ROUTES.account.orders.detail(quote.convertedOrder.orderId)}?tab=invoices`
              : STORE_ROUTES.account.invoices,
          },
        ]}
      />
      <QuoteDetailHeader quote={quote} status={status} />

      <QuoteDetailNotices
        error={error}
        onRetry={() => void refetch()}
        retrying={isFetching}
        expiredRefusal={refusedExpired ? (accept.error ?? changes.error) : null}
        legacy={quote.legacy === true}
      />

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start">
        <div className="min-w-0 space-y-5">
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
          {supplement ? (
            <QuoteSupplementCard quote={quote} applied={amendmentOf(base.data, quote.id)} />
          ) : null}
          <QuoteLinesCard quote={quote} markUnsellable={unsellable} />
          <QuoteAmendments quote={quote} />
          {actions.accept ? (
            <QuoteAcceptPanel
              quote={quote}
              {...(supplement ? { acceptEffect: S.acceptEffect(orderNumber) } : {})}
              pending={answering}
              error={accept.error}
              onRequestChanges={askForChanges}
              onAccept={() => accept.mutate({ quoteId: quote.id, version: quote.version })}
              confirming={confirming}
              onConfirmingChange={setConfirming}
            />
          ) : null}
          <QuoteHistory quote={quote} />
        </div>
        <div className="space-y-5">
          <QuoteTotalsCard quote={quote} />
          <QuoteInfoCard quote={quote} status={status} />
        </div>
      </div>

      {actions.accept ? (
        <QuoteActionBar
          total={shownTotals(quote)?.total}
          pending={answering}
          onAccept={() => setConfirming(true)}
          onRequestChanges={askForChanges}
        />
      ) : null}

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
