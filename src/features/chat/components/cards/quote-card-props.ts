import type { QuoteCardPayload } from "../../card-payloads";
import type { ChatCard } from "../../types";

export interface QuoteCardProps {
  conversationId: string;
  messageId: string;
  card: ChatCard;
  payload: QuoteCardPayload;
  /** The customer may act here (chat-conversations:UPDATE). */
  canAct: boolean;
}
