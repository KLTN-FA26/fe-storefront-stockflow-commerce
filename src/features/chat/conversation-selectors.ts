import { STORE_ROUTES } from "@/constants";
import { CHAT_PROJECT_LABELS as P } from "@/constants/chat-project";
import { FLOW_TEXT } from "@/constants/chat-selectors-text";
import { CHAT_ATTACH_INTENTS } from "@/constants/routes";

import { contextKindLabel } from "./labels";
import { ORDER_CONTRACT_ANCHOR } from "./message-selectors";

import type { ChatContext, ChatConversation, ChatMessage } from "./types";
import type { ChatAttachIntent } from "@/constants/routes";

/**
 * Where a context of the conversation opens in the customer's own pages; null when nowhere. A DRAFT quote or order
 * is not the customer's to see yet (BE: a draft quote answers 404 to the customer; 17 §5.2 for orders), so its chip
 * is not a link — it used to open a 404 page (WF-02 audit, item 6). `status` comes with the conversation detail only.
 * A contract has no page of its own: it opens its order's contract section, when the thread knows the order
 * (`contractOrderId`, SF-UX-26).
 */
export function contextHref(
  context: Pick<ChatContext, "kind" | "refId"> & {
    status?: string | null | undefined;
    slug?: string | null | undefined;
  },
  contractOrderId?: string | null,
): string | null {
  if ((context.kind === "QUOTE" || context.kind === "ORDER") && context.status === "DRAFT")
    return null;
  switch (context.kind) {
    case "VARIANT":
      return context.slug ? STORE_ROUTES.catalog.detail(context.slug) : null;
    case "DESIGN":
      return STORE_ROUTES.design.detail(context.refId);
    case "DESIGN_PROJECT":
      return STORE_ROUTES.design.project(context.refId);
    case "QUOTE":
      return STORE_ROUTES.account.quotes.detail(context.refId);
    case "ORDER":
      return STORE_ROUTES.account.orders.detail(context.refId);
    case "CONTRACT":
      return contractOrderId
        ? `${STORE_ROUTES.account.orders.detail(contractOrderId)}#${ORDER_CONTRACT_ANCHOR}`
        : null;
    default:
      return null;
  }
}

/** The conversation's name: its subject, else what it is about, else a plain "chat with Sales". */
export function conversationTitle(conversation: ChatConversation): string {
  if (conversation.project) return conversation.project.name || P.projects;
  if (conversation.project === null || conversation.general === true) return P.general;
  const subject = conversation.subject?.trim();
  if (subject) return subject;
  const primary =
    conversation.contexts.find((context) => context.primary) ?? conversation.contexts[0];
  if (primary) {
    return primary.label
      ? `${contextKindLabel(primary.kind)} ${primary.label}`
      : FLOW_TEXT.selectorsText1(contextKindLabel(primary.kind).toLowerCase());
  }
  return FLOW_TEXT.selectorsText2;
}

/** One line of preview for the list: text, file name, or the card's fallback text. */
export function messagePreview(message: ChatMessage | null | undefined): string {
  if (!message) return FLOW_TEXT.selectorsText3;
  if (message.deleted) return FLOW_TEXT.selectorsText4;
  const author = message.senderType === "CUSTOMER" ? FLOW_TEXT.selectorsText5 : "";
  const body = message.body?.trim();
  if (body) return `${author}${body}`;
  const file = message.attachments[0]?.fileName;
  if (file) return FLOW_TEXT.selectorsText6(author, file);
  return message.kind === "CARD" ? FLOW_TEXT.selectorsText7 : FLOW_TEXT.selectorsText8;
}

/** A message the customer wrote and may still take back (C13: within 5 minutes, text or file). */
export function canTakeBack(message: ChatMessage, now: Date = new Date()): boolean {
  if (message.senderType !== "CUSTOMER" || message.deleted) return false;
  if (message.kind !== "TEXT" && message.kind !== "ATTACHMENT") return false;
  return now.getTime() - new Date(message.sentAt).getTime() < 5 * 60_000;
}

/** A client message id for C5/C6 (`^[A-Za-z0-9._:-]{1,64}$`), kept across retries of one send. */
export function newClientMessageId(): string {
  return `sf-${globalThis.crypto.randomUUID()}`;
}

/**
 * The `?attach=` a page sent with the customer, kept only for a contract's conversation: `pdf` asks for the signed
 * copy of the contract, which means nothing elsewhere. Anything else is dropped.
 */
export function signedCopyIntentOf(
  contextKind: string | null | undefined,
  attach: string | null | undefined,
): ChatAttachIntent | undefined {
  if (contextKind !== "CONTRACT") return undefined;
  return (CHAT_ATTACH_INTENTS as readonly string[]).includes(attach ?? "")
    ? (attach as ChatAttachIntent)
    : undefined;
}
