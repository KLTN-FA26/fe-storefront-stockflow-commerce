"use client";

import { useState } from "react";

import { STORE_ROUTES } from "@/constants";
import { QUOTE_SUPPLEMENT_LABELS as S } from "@/constants/quote-supplement";

import { hasUnsellableLine, UNSELLABLE_QUOTE_NOTICE } from "@/lib/domain/quote-purchasability";
import { QUOTE_REVISING_STATUS, quoteStatusMetaOf } from "@/lib/domain/status-map";
import { daysLeftText, formatDate } from "@/lib/format/date";

import { Facts } from "@/components/storefront/desk/paper";
import { Button } from "@/components/ui/button";

import { closedCardMeta, quoteStatusMeta } from "../../labels";
import { useQuotePricing } from "../../queries";
import { isPastValidity, quoteButtonsOf } from "../../selectors";
import { useGoods } from "../use-goods";

import { useActionLook } from "./next-ask";
import { RequestChangesDialog } from "./quote-changes-dialog";
import { AcceptQuoteDialog } from "./quote-dialogs";
import { lineNameOf, lineTermsOf, QuoteLines } from "./quote-lines";
import { Amount, cardMoney, Slip, SlipError, SlipLink } from "./slip";
import { useCardActionState } from "./use-card-action";

import type { QuoteCardPayload } from "../../card-payloads";
import type { ChatCard, QuotePricing } from "../../types";
import type { Fact } from "@/components/storefront/desk/paper";

export interface QuoteCardProps {
  conversationId: string;
  messageId: string;
  card: ChatCard;
  payload: QuoteCardPayload;
  /** The customer may act here (chat-conversations:UPDATE). */
  canAct: boolean;
}

const BUTTON_LABEL = { ACCEPT: "Chấp nhận báo giá", REQUEST_CHANGES: "Yêu cầu sửa" } as const;

/** What the quote comes to and until when it holds: once answered, what was accepted. */
function factsOf(payload: QuoteCardPayload, open: boolean): (Fact | null)[] {
  const accepted = payload.acceptedTotal;
  const total = accepted ?? payload.proposedTotal;
  return [
    total == null
      ? null
      : {
          name: accepted == null ? "Tổng cộng" : "Đã chấp nhận, có thuế GTGT",
          value: <Amount>{cardMoney(total, payload.currency)}</Amount>,
        },
    open && payload.validUntil
      ? {
          name: "Hiệu lực đến",
          value: formatDate(payload.validUntil),
          note: daysLeftText(payload.validUntil),
        }
      : null,
    payload.requestedDeliveryDate
      ? { name: "Cần hàng ngày", value: formatDate(payload.requestedDeliveryDate) }
      : null,
  ];
}

/** What the total is made of, once the quote itself is read and says the same total; until then, that it is all in it. */
function partsOf(payload: QuoteCardPayload, read: QuotePricing | undefined): string {
  const { subtotal, fees, tax, total } = read?.proposed ?? {};
  if (subtotal == null || tax == null || total !== payload.proposedTotal) {
    return "Đã gồm phí và thuế GTGT";
  }
  const plate = read?.fees.every(({ kind }) => kind === "PLATE_FEE");
  const money = (amount: number) => cardMoney(amount, payload.currency);
  return [
    `Tiền hàng ${money(subtotal)}`,
    fees ? `${plate ? "phí khuôn" : "các khoản phí"} ${money(fees)}` : null,
    `thuế GTGT ${money(tax)}`,
  ]
    .filter(Boolean)
    .join(", ");
}

/** QUOTE card (plan B.7.3): the buttons are exactly `customerActions`, off once `validUntil` passed. */
export function QuoteCard({ conversationId, messageId, card, payload, canAct }: QuoteCardProps) {
  const [dialog, setDialog] = useState<"ACCEPT" | "REQUEST_CHANGES" | null>(null);
  const action = useCardActionState(conversationId, messageId);
  const look = useActionLook(messageId);
  const { lines } = payload;
  const only = lines.length === 1 ? lines[0] : undefined;
  const { goods } = useGoods(
    { quoteId: payload.quoteId },
    lines.map((line) => ({
      src: null,
      said: [line.name, line.designName, line.productName, line.variantName, line.sku],
    })),
  );
  const expired = isPastValidity(payload.validUntil);
  const revising = payload.revising === true;
  const supplement = payload.kind === "SUPPLEMENT";
  const state =
    (revising && payload.revisionCause === "SALES_WITHDRAWN" ? QUOTE_REVISING_STATUS : null) ??
    closedCardMeta(card.state) ??
    (expired && payload.status === "SENT"
      ? quoteStatusMeta("EXPIRED")
      : quoteStatusMetaOf(payload.status, payload.kind));
  const buttons = canAct && !revising ? quoteButtonsOf(card, payload.validUntil) : [];
  const offered = (name: string) =>
    buttons.some(({ action: offer, disabled }) => offer === name && !disabled);
  const pricing = useQuotePricing(payload.quoteId, offered("ACCEPT") || dialog === "ACCEPT");
  const unsellable = hasUnsellableLine(pricing.data?.lines ?? []);
  const close = (open: boolean) => {
    if (!open) {
      setDialog(null);
      action.clear();
    }
  };

  return (
    <Slip
      kind={supplement ? S.supplement : "Báo giá"}
      number={
        payload.revision && payload.revision > 1
          ? `${payload.number}, bản ${payload.revision}`
          : payload.number
      }
      state={state}
      yours={buttons.some(({ disabled }) => !disabled)}
      title={only ? lineNameOf(only) : null}
      about={only ? lineTermsOf(only, payload.currency) : null}
      goods={goods}
      windows={3}
      actions={
        <>
          {buttons.map(({ action: name, disabled }) => (
            <Button
              key={name}
              type="button"
              variant={name === "ACCEPT" ? look : "outline"}
              disabled={disabled || action.pending || (name === "ACCEPT" && unsellable)}
              onClick={() => {
                if (name === "ACCEPT") void pricing.refetch();
                setDialog(name);
              }}
            >
              {BUTTON_LABEL[name]}
            </Button>
          ))}
          {payload.convertedOrderId ? (
            <SlipLink href={STORE_ROUTES.account.orders.detail(payload.convertedOrderId)}>
              Xem đơn hàng
            </SlipLink>
          ) : (
            <SlipLink href={STORE_ROUTES.account.quotes.detail(payload.quoteId)}>
              Xem báo giá
            </SlipLink>
          )}
        </>
      }
    >
      {supplement && payload.baseNumber && !payload.number.startsWith(payload.baseNumber) ? (
        <p className="text-ink-secondary tabular-nums">{S.listOf(payload.baseNumber)}</p>
      ) : null}
      {revising && payload.revisionNote ? (
        <p className="whitespace-pre-wrap">{payload.revisionNote}</p>
      ) : null}
      {only ? null : <QuoteLines lines={lines} currency={payload.currency} />}
      <Facts
        size="md"
        facts={factsOf(payload, card.state === "OPEN" && !expired)}
        className="gap-x-8"
      />
      {payload.proposedTotal != null && payload.acceptedTotal == null ? (
        <p className="text-ink-secondary -mt-2 text-pretty tabular-nums">
          {partsOf(payload, pricing.data)}
        </p>
      ) : null}
      {unsellable && offered("ACCEPT") ? <p>{UNSELLABLE_QUOTE_NOTICE}</p> : null}
      {expired && card.state === "OPEN" && payload.status === "SENT" ? (
        <p>Quý khách cần giá này thì nhắn cho chúng tôi để lập lại báo giá.</p>
      ) : null}
      {dialog === null ? <SlipError>{action.error}</SlipError> : null}
      <AcceptQuoteDialog
        open={dialog === "ACCEPT" && !revising}
        onOpenChange={close}
        lines={lines}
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
          offered("REQUEST_CHANGES")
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
    </Slip>
  );
}
