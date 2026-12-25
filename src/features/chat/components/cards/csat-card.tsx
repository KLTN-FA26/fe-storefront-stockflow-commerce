"use client";

import { closedCardMeta } from "../../labels";
import { CsatForm } from "../csat-form";

import { Slip } from "./slip";
import { useCardActionState } from "./use-card-action";

import type { CsatCardPayload } from "../../card-payloads";
import type { ChatCard } from "../../types";

interface CsatCardProps {
  conversationId: string;
  messageId: string;
  card: ChatCard;
  payload: CsatCardPayload;
  canAct: boolean;
}

/** CSAT_SURVEY (plan B.7.6): RATE while the card offers it. */
export function CsatCard({ conversationId, messageId, card, payload, canAct }: CsatCardProps) {
  const action = useCardActionState(conversationId, messageId);
  const canRate = canAct && card.state !== "CLOSED" && card.customerActions.includes("RATE");
  const given = payload.score ? `${payload.score}/${payload.scale ?? 5} sao` : null;
  return (
    <Slip
      kind="Đánh giá"
      state={given ? { label: given, tone: "positive" } : closedCardMeta(card.state)}
      title={
        canRate
          ? "Quý khách có hài lòng với cuộc trò chuyện này?"
          : given
            ? "Cảm ơn Quý khách đã đánh giá"
            : "Phần đánh giá đã đóng"
      }
    >
      {canRate ? (
        <CsatForm
          idPrefix={`csat-${messageId}`}
          pending={action.pending}
          error={action.error}
          onRate={(values) => action.submit({ action: "RATE", ...values })}
        />
      ) : null}
    </Slip>
  );
}
