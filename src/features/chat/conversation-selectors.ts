import { STORE_ROUTES } from "@/constants";
import { CHAT_ATTACH_INTENTS } from "@/constants/routes";

import { formatMoney } from "@/lib/format/money";

import { cardKindLabel } from "./labels";

import type { ChatContext, ChatMessage } from "./types";
import type { ChatAttachIntent } from "@/constants/routes";

/**
 * Where a context of the conversation opens in the customer's own pages; null when nowhere. A DRAFT quote or order
 * is not the customer's to see yet (BE: a draft quote answers 404 to the customer; 17 §5.2 for orders), so its chip
 * is not a link — it used to open a 404 page (WF-02 audit, item 6). `status` comes with the conversation detail only.
 * A contract has no page of its own: it opens its place in its order, when the thread knows the order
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
        ? `${STORE_ROUTES.account.orders.detail(contractOrderId)}?tab=contract`
        : null;
    default:
      return null;
  }
}

/** What the last message of a conversation says, for its row in the list. */
export interface LastLine {
  /** The customer's own words, which the row marks. */
  mine: boolean;
  text: string;
}

/** A paper by its kind; one that asks for money by how much, since the row's tag says already that it waits. */
function paperLineOf(card: ChatMessage["card"]): string {
  if (card?.view.type === "TRANSFER" && card.state === "OPEN" && card.view.payload.amount > 0) {
    const { amount, currency } = card.view.payload;
    const money = formatMoney(amount, currency === "USD" || currency === "CNY" ? currency : "VND");
    return `${cardKindLabel("PAYMENT_INFO")}, ${money}`;
  }
  return cardKindLabel(card?.kind);
}

/** The row's line under the name: what was written, a file by its name, a paper by its kind (never by its number). */
export function lastLineOf(message: ChatMessage | null | undefined): LastLine | null {
  if (!message) return null;
  const mine = message.senderType === "CUSTOMER";
  if (message.deleted) return { mine, text: "Tin nhắn đã thu hồi" };
  if (message.kind === "CARD") return { mine, text: paperLineOf(message.card) };
  const text =
    message.body?.replace(/\s+/g, " ").trim() ||
    (message.attachments.some((file) => file.contentType?.startsWith("image/"))
      ? "Đã gửi ảnh"
      : message.attachments[0]?.fileName);
  return { mine, text: text || "Tin nhắn mới" };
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
