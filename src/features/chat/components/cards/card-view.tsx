"use client";

import type { ChatCard } from "../../types";
import { CancellationRequestCard } from "./cancellation-request-card";
import { ContractCard } from "./contract-card";
import { CsatCard } from "./csat-card";
import { DeliveryFailureCard } from "./delivery-failure-card";
import { InvoiceCard } from "./invoice-card";
import { OrderStatusCard } from "./order-status-card";
import { ProductionProgressCard } from "./production-progress-card";
import { QuoteCard } from "./quote-card";
import { DesignQuoteRequestCard, ProjectQuoteRequestCard } from "./quote-request-card";
import { ReturnRequestCard } from "./return-request-card";
import { SampleApprovalCard } from "./sample-approval-card";
import { ShortfallChatCard } from "./shortfall-card";
import { TransferCard } from "./transfer-card";

interface CardViewProps {
  conversationId: string;
  messageId: string;
  card: ChatCard;
  /** The card's fallback text (BE `body`), shown for a kind the storefront does not draw. */
  body: string | null | undefined;
  canAct: boolean;
  /** CONTRACT: when the customer sent the signed copy after it (`signedCopiesOf`). */
  signedCopyAt?: string | null | undefined;
}

/**
 * Draws a card from its kind, payload and state (plan B.7). Buttons come from `customerActions`
 * only: `staffActions` is not even parsed into the storefront's card.
 */
export function CardView({
  conversationId,
  messageId,
  card,
  body,
  canAct,
  signedCopyAt,
}: CardViewProps) {
  const view = card.view;
  switch (view.type) {
    case "DESIGN_QUOTE_REQUEST":
      return <DesignQuoteRequestCard payload={view.payload} />;
    case "PROJECT_QUOTE_REQUEST":
      return <ProjectQuoteRequestCard payload={view.payload} />;
    case "QUOTE":
      return (
        <QuoteCard
          conversationId={conversationId}
          messageId={messageId}
          card={card}
          payload={view.payload}
          canAct={canAct}
        />
      );
    case "CONTRACT":
      return <ContractCard payload={view.payload} signedCopyAt={signedCopyAt} />;
    case "TRANSFER":
      return <TransferCard payload={view.payload} reminder={view.reminder} />;
    case "CSAT":
      return (
        <CsatCard
          conversationId={conversationId}
          messageId={messageId}
          card={card}
          payload={view.payload}
          canAct={canAct}
        />
      );
    case "ORDER_STATUS":
      return <OrderStatusCard card={card} payload={view.payload} />;
    case "INVOICE":
      return <InvoiceCard card={card} payload={view.payload} />;
    case "SAMPLE_APPROVAL":
      return (
        <SampleApprovalCard
          conversationId={conversationId}
          messageId={messageId}
          card={card}
          payload={view.payload}
          canAct={canAct}
        />
      );
    // D11: no customer action on these four; each links to its page.
    case "CANCELLATION_REQUEST":
      return <CancellationRequestCard payload={view.payload} />;
    case "RETURN_REQUEST":
      return <ReturnRequestCard payload={view.payload} />;
    case "DELIVERY_FAILURE":
      return <DeliveryFailureCard payload={view.payload} />;
    case "PRODUCTION_PROGRESS":
      return <ProductionProgressCard payload={view.payload} />;
    // P7: the one after-sales card the customer acts on (chooses make-up / reduce)
    case "DELIVERY_SHORTFALL":
      return (
        <ShortfallChatCard conversationId={conversationId} payload={view.payload} canAct={canAct} />
      );
    case "UNKNOWN":
      return (
        <p className="border-border-default bg-bg-surface text-ink-primary max-w-md rounded-[var(--r-lg)] border p-[var(--card-pad)] text-sm">
          {body?.trim() || "Thông tin từ Sale"}
        </p>
      );
  }
}
