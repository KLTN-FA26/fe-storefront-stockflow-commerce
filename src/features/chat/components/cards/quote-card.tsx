"use client";

import Link from "next/link";
import { useState } from "react";

import { STORE_ROUTES } from "@/constants";
import { FLOW_TEXT } from "@/constants/chat-quote-card-text";

import { hasUnsellableLine, UNSELLABLE_QUOTE_NOTICE } from "@/lib/domain/quote-purchasability";
import { QUOTE_REVISING_STATUS, quoteStatusMetaOf } from "@/lib/domain/status-map";

import { Button } from "@/components/ui/button";

import { closedCardMeta, quoteStatusMeta } from "../../labels";
import { useQuotePricing } from "../../queries";
import { isPastValidity, quoteButtonsOf } from "../../selectors";

import { CARD_LINK, CardFrame } from "./card-frame";
import { QuoteCardDetails } from "./quote-card-details";
import { RequestChangesDialog } from "./quote-changes-dialog";
import { AcceptQuoteDialog } from "./quote-dialogs";
import { useCardActionState } from "./use-card-action";

import type { QuoteCardProps } from "./quote-card-props";

const BUTTON_LABEL = {
  ACCEPT: FLOW_TEXT.quoteCardText1,
  REQUEST_CHANGES: FLOW_TEXT.quoteCardText2,
} as const;

/** QUOTE card (plan B.7.3): the buttons are exactly `customerActions`, off once `validUntil` passed. */
export function QuoteCard({ conversationId, messageId, card, payload, canAct }: QuoteCardProps) {
  const [dialog, setDialog] = useState<"ACCEPT" | "REQUEST_CHANGES" | null>(null);
  const action = useCardActionState(conversationId, messageId);
  const expired = isPastValidity(payload.validUntil);
  const revising = payload.revising === true;
  const status =
    (revising && payload.revisionCause === "SALES_WITHDRAWN" ? QUOTE_REVISING_STATUS : null) ??
    closedCardMeta(card.state) ??
    (expired && payload.status === "SENT"
      ? quoteStatusMeta("EXPIRED")
      : quoteStatusMetaOf(payload.status, payload.kind));
  const buttons = canAct && !revising ? quoteButtonsOf(card, payload.validUntil) : [];
  const acceptOffered = buttons.some(
    ({ action: name, disabled }) => name === "ACCEPT" && !disabled,
  );
  const changesOffered = buttons.some(
    ({ action: name, disabled }) => name === "REQUEST_CHANGES" && !disabled,
  );
  const pricing = useQuotePricing(payload.quoteId, acceptOffered || dialog === "ACCEPT");
  const unsellable = hasUnsellableLine(pricing.data?.lines ?? []);
  const close = (open: boolean) => {
    if (!open) {
      setDialog(null);
      action.clear();
    }
  };

  return (
    <CardFrame
      eyebrow={FLOW_TEXT.quoteCardText3(
        payload.revision ? FLOW_TEXT.quoteCardText17(payload.revision) : "",
      )}
      title={payload.number}
      status={status}
      footer={
        <>
          {buttons.map(({ action: name, disabled }) => (
            <Button
              key={name}
              type="button"
              variant={name === "ACCEPT" ? "default" : "outline"}
              disabled={disabled || action.pending || (name === "ACCEPT" && unsellable)}
              className="min-h-11 rounded-[var(--r-md)] px-4"
              onClick={() => {
                if (name === "ACCEPT") void pricing.refetch();
                setDialog(name);
              }}
            >
              {BUTTON_LABEL[name]}
            </Button>
          ))}
          <Link href={STORE_ROUTES.account.quotes.detail(payload.quoteId)} className={CARD_LINK}>
            {FLOW_TEXT.quoteCardText4}
          </Link>
        </>
      }
    >
      <QuoteCardDetails payload={payload} revising={revising} pricing={pricing.data} />
      {unsellable && acceptOffered ? (
        <p className="text-warning-ink">{UNSELLABLE_QUOTE_NOTICE}</p>
      ) : null}
      {expired && card.state === "OPEN" ? (
        <p className="text-ink-secondary">{FLOW_TEXT.quoteCardText16}</p>
      ) : null}
      {payload.convertedOrderId ? (
        <p className="text-ink-secondary">
          <Link
            href={STORE_ROUTES.account.orders.detail(payload.convertedOrderId)}
            className={CARD_LINK}
          >
            {quoteStatusMetaOf("CONVERTED", payload.kind).label}{" "}
            <span className="font-mono tabular-nums">{payload.convertedOrderNumber ?? ""}</span>
          </Link>
        </p>
      ) : null}
      {action.error && dialog === null ? (
        <p role="alert" className="text-danger-ink">
          {action.error}
        </p>
      ) : null}
      <AcceptQuoteDialog
        open={dialog === "ACCEPT" && !revising}
        onOpenChange={close}
        lines={payload.lines}
        total={payload.proposedTotal}
        pending={action.pending}
        error={action.error}
        pricing={pricing.data}
        pricingFailed={pricing.isError}
        unsellable={unsellable}
        currency={payload.currency}
        onAccept={() =>
          action.submit({ action: "ACCEPT", version: payload.version }, () => setDialog(null))
        }
        onRequestChanges={
          changesOffered
            ? () => {
                action.clear();
                setDialog("REQUEST_CHANGES");
              }
            : undefined
        }
      />
      <RequestChangesDialog
        open={dialog === "REQUEST_CHANGES" && !revising}
        onOpenChange={close}
        pending={action.pending}
        error={action.error}
        onRequest={(note) =>
          action.submit({ action: "REQUEST_CHANGES", version: payload.version, note }, () =>
            setDialog(null),
          )
        }
      />
    </CardFrame>
  );
}
