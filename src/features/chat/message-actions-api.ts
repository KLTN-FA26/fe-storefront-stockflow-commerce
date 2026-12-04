import { api } from "@/lib/api/client";

import { BASE, enc, conversationPath, withSignal } from "./conversation-api";
import {
  acceptQuoteInputSchema,
  chatConversationDtoSchema,
  chatDownloadLinkDtoSchema,
  chatMessageDtoSchema,
  chatUnreadDtoSchema,
  quotePricingDtoSchema,
  rateInputSchema,
  requestChangesInputSchema,
  requestReprintInputSchema,
  chatTextSchema,
} from "./schemas";

import type {
  CardActionBody,
  ChatConversation,
  ChatDownloadLink,
  ChatMessage,
  ChatUnread,
  QuotePricing,
  RateInput,
} from "./types";

/** D137: a sample answer names its SKU; without one it answers every SKU still waiting. */
const skuOf = (line: string | undefined) => (line ? { productionOrderLineId: line } : {});

/** The body C10 expects for one action, validated before it leaves (ChatRequests.CardAction). */
export function cardActionBody(body: CardActionBody): Record<string, unknown> {
  switch (body.action) {
    case "ACCEPT": {
      const { version } = acceptQuoteInputSchema.parse(body);
      return { action: "ACCEPT", version };
    }
    case "REQUEST_CHANGES": {
      const { version, note } = requestChangesInputSchema.parse(body);
      return { action: "REQUEST_CHANGES", version, note };
    }
    case "APPROVE":
      return { action: "APPROVE", ...skuOf(body.productionOrderLineId) };
    case "REQUEST_REPRINT": {
      const { note } = requestReprintInputSchema.parse(body);
      return { action: "REQUEST_REPRINT", note, ...skuOf(body.productionOrderLineId) };
    }
    case "RATE": {
      const { score, comment } = rateInputSchema.parse(body);
      return { action: "RATE", score, ...(comment ? { comment } : {}) };
    }
  }
}

/** C10: act on a card. The document's own refusals come back as they are (SKU_NOT_SELLABLE…). */
export async function actOnCard(
  id: string,
  messageId: string,
  body: CardActionBody,
): Promise<ChatMessage> {
  const { data } = await api.post<unknown>(
    conversationPath(id, `/cards/${enc(messageId)}/actions`),
    cardActionBody(body),
  );
  return chatMessageDtoSchema.parse(data);
}

/** C11: rate a resolved conversation, once. */
export async function rateConversation(id: string, input: RateInput): Promise<ChatConversation> {
  const { score, comment } = rateInputSchema.parse(input);
  const { data } = await api.post<unknown>(conversationPath(id, "/csat"), {
    score,
    ...(comment ? { comment } : {}),
  });
  return chatConversationDtoSchema.parse(data);
}

/** C12: correct one's own text within 5 minutes of sending it. */
export async function editMessage(
  id: string,
  messageId: string,
  text: string,
): Promise<ChatMessage> {
  const { data } = await api.patch<unknown>(conversationPath(id, `/messages/${enc(messageId)}`), {
    text: chatTextSchema.parse(text),
  });
  return chatMessageDtoSchema.parse(data);
}

/** C13: take back one's own text or file within 5 minutes; it then shows as deleted. */
export async function deleteMessage(id: string, messageId: string): Promise<ChatMessage> {
  const { data } = await api.delete<unknown>(conversationPath(id, `/messages/${enc(messageId)}`));
  return chatMessageDtoSchema.parse(data);
}

/** C14: the badge — conversations and messages the customer has not read. */
export async function getMyUnread(signal?: AbortSignal): Promise<ChatUnread> {
  const { data } = await api.get<unknown>(`${BASE}/unread-count`, withSignal(signal));
  return chatUnreadDtoSchema.parse(data);
}

/**
 * The client path of a CONTRACT card's `documentPath` (`/api/v1/orders/me/{orderId}/contract/document`):
 * the client's base is `/api` and `next.config.ts` rewrites it to the BE's `/api/v1`, so the
 * `/api/v1` prefix goes. Anything that is not a same-origin BE path is ignored for the order's own
 * path: an absolute URL would bypass the base and carry the bearer token to another host.
 */
export function contractDocumentPath(documentPath: string | null | undefined, orderId: string) {
  const match = /^\/api\/v1(\/[A-Za-z0-9/_.-]+)$/.exec(documentPath ?? "");
  return match?.[1] && !match[1].includes("..")
    ? match[1]
    : `/orders/me/${enc(orderId)}/contract/document`;
}

/** GET the contract's file link (BE CustomerSalesContractController → `{url, expiresAt}`). */
export async function getContractDocumentLink(
  documentPath: string | null | undefined,
  orderId: string,
): Promise<ChatDownloadLink> {
  const { data } = await api.get<unknown>(contractDocumentPath(documentPath, orderId));
  return chatDownloadLinkDtoSchema.parse(data);
}

/**
 * The pricing of the quote a QUOTE card shows (BE QuoteController `GET /quotes/{id}`: the customer reads
 * their own sent quote), for the acceptance dialog's MOQ and preview — the card payload does not carry it.
 */
export async function getQuotePricing(
  quoteId: string,
  signal?: AbortSignal,
): Promise<QuotePricing> {
  const { data } = await api.get<unknown>(
    `/quotes/${encodeURIComponent(quoteId)}`,
    withSignal(signal),
  );
  return quotePricingDtoSchema.parse(data);
}
