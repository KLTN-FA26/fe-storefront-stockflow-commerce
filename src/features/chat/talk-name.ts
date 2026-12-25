import { CHAT_PROJECT_LABELS } from "@/constants/chat-project";

import { goodNameOf } from "./goods";
import { shownContexts } from "./thread-facts";

import type { Good } from "./goods";
import type { ChatContext, ChatConversation } from "./types";

/** What a talk about nothing in particular is called. */
export const GENERAL_TALK = CHAT_PROJECT_LABELS.general;

const attachedAt = (context: ChatContext) =>
  context.attachedAt ? Date.parse(context.attachedAt) || 0 : 0;

/** The orders a conversation is about, the one it came to last first (an order still in draft is not theirs to see). */
export function talkOrdersOf(conversation: Pick<ChatConversation, "contexts">): ChatContext[] {
  return shownContexts(conversation.contexts)
    .filter((context) => context.kind === "ORDER" && context.status !== "DRAFT")
    .map((context, index) => ({ context, index }))
    .sort((a, b) => attachedAt(b.context) - attachedAt(a.context) || b.index - a.index)
    .map(({ context }) => context);
}

/** The order whose goods a conversation is called by; undefined where something else names it. */
function namingOrderOf(
  conversation: Pick<ChatConversation, "project" | "contexts">,
): string | undefined {
  const orders = conversation.project ? [] : talkOrdersOf(conversation);
  return orders.length === 1 ? orders[0]?.refId : undefined;
}

/**
 * What a conversation is called, never by a code: its design project; without one, the goods of the one order it is
 * about, once they are known; else a general talk. Several ended general talks lie together, so each of those keeps the
 * subject it was opened with.
 */
export function talkNameOf(
  conversation: Pick<ChatConversation, "project" | "subject" | "contexts" | "resolvedAt">,
  goods?: readonly Pick<Good, "said">[] | null,
): string {
  if (conversation.project) return conversation.project.name?.trim() || "Dự án thiết kế";
  if (namingOrderOf(conversation)) {
    // Still being read: no name rather than a wrong one for a moment.
    if (goods?.length === 0) return "";
    const name = goodNameOf(goods?.[0]);
    if (name) return name;
  }
  const subject = conversation.resolvedAt ? conversation.subject?.trim() : null;
  return subject || GENERAL_TALK;
}
