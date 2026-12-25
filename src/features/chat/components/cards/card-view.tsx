"use client";

import { answeredInWords } from "../../asks";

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
import { Slip } from "./slip";
import { TransferCard } from "./transfer-card";

import type { Place } from "../../asks";
import type { ChatCard } from "../../types";
import type { AnswerPaper } from "./answer-in-words";

interface CardViewProps {
  conversationId: string;
  messageId: string;
  card: ChatCard;
  /** The card's fallback text (BE `body`), shown for a kind the storefront does not draw. */
  body: string | null | undefined;
  canAct: boolean;
  /** CONTRACT: when the customer sent the signed copy after it (`signedCopiesOf`). */
  signedCopyAt?: string | null | undefined;
  /** Quotes the paper over the customer's next words; absent where nothing can be written. */
  onReply?: AnswerPaper | undefined;
  /** CONTRACT: the supplementary quote to be answered first, and the way to it. */
  supplement?: Place | undefined;
  onJump?: ((place: Place) => void) | undefined;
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
  onReply,
  supplement,
  onJump,
}: CardViewProps) {
  const view = card.view;
  const awaited = answeredInWords(card);
  const words = { messageId, awaited, onAnswer: awaited ? onReply : undefined };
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
      return (
        <ContractCard
          messageId={messageId}
          payload={view.payload}
          signedCopyAt={signedCopyAt}
          supplement={supplement}
          onJump={onJump}
        />
      );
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
    // D11: no customer action on these four, each links to its page; what is to be agreed is agreed in words.
    case "CANCELLATION_REQUEST":
      return <CancellationRequestCard payload={view.payload} />;
    case "RETURN_REQUEST":
      return <ReturnRequestCard payload={view.payload} />;
    case "DELIVERY_FAILURE":
      return <DeliveryFailureCard payload={view.payload} {...words} />;
    case "PRODUCTION_PROGRESS":
      return <ProductionProgressCard payload={view.payload} />;
    // P7 / GT-43: information only, the way forward is agreed with the customer and recorded by us
    case "DELIVERY_SHORTFALL":
      return <ShortfallChatCard payload={view.payload} {...words} />;
    case "UNKNOWN":
      return (
        <Slip kind="Thông báo">
          <p className="text-support whitespace-pre-wrap">
            {body?.trim() || "Quý khách nhắn cho chúng tôi để biết nội dung này."}
          </p>
        </Slip>
      );
  }
}
