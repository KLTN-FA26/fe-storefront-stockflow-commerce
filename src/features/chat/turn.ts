import { askedWordOf } from "./asks";
import { ANSWER_AWAITED } from "./labels";
import { isEnded } from "./message-selectors";

import type { ChatConversation } from "./types";

/**
 * The one short word a conversation carries in the list, and only when it waits for the customer: what its newest open
 * paper asks of them (BE `latestStatus`), else that an answer is awaited. Whatever waits for us is ours to follow.
 */
export function turnWordOf(
  conversation: Pick<ChatConversation, "status" | "latestStatus" | "waitingOn">,
): string | null {
  if (isEnded(conversation.status)) return null;
  const latest = conversation.latestStatus;
  const asked = latest ? askedWordOf(latest.cardKind, latest.status) : null;
  return asked ?? (conversation.waitingOn === "CUSTOMER" ? ANSWER_AWAITED : null);
}
