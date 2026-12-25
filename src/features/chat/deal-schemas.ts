/**
 * Chat by deal, option A (BE `feat/chat-by-deal`, contract `chat-deal-api.md`): the message's deal and quoted message,
 * and the conversation's deals for the filter row and the panel. Every field is added to the BE views, which omit null
 * fields, so everything the BE may leave out is `.nullish()`; an older BE without them parses to "no deal".
 */

import { z } from "zod";

/** One of ours by name, without the trade our own lists add to it ("Nguyễn Minh (Sale)"): the page says it in words. */
export const personName = z
  .string()
  .nullish()
  .transform((name) => name?.replace(/\s*\(sales?\)\s*$/i, "") ?? null);

const id = z.string().min(1);
const text = z.string().nullish();
const money = z.number().nullish();
const count = z.number().int().nullish();

/** The "Thiết kế" chip's pseudo-key: a topic, not a deal (no dossier, no documents). */
export const DEAL_DESIGN_KEY = "DESIGN";

/** `ChatMessageView.Deal`: the deal as the customer may see it; numbers they may not see are null. */
export const chatMessageDealSchema = z.object({
  key: id,
  design: z.boolean().nullish(),
  label: text,
  quoteId: text,
  quoteNumber: text,
  orderId: text,
  orderNumber: text,
});

/** `ChatMessageView.ReplyTo`: enough to draw the quote above the reply and jump to it by `seq`. */
export const chatReplyToSchema = z.object({
  id,
  seq: z.number().int(),
  kind: z.string().nullish(),
  senderType: z.string().nullish(),
  senderName: personName,
  excerpt: text,
  cardKind: text,
  cardNumber: text,
  deleted: z.boolean().nullish(),
});

const dealQuoteSchema = z.object({ id, number: text, status: text });
const dealOrderSchema = z.object({
  id,
  number: text,
  status: text,
  total: money,
  currency: text,
});
const dealContractSchema = z.object({ id, number: text, status: text });
const dealInstallmentsSchema = z.object({
  paid: z.number().int(),
  total: z.number().int(),
  paidAmount: money,
  totalAmount: money,
  outstanding: money,
  nextDueDate: text,
  nextDueAmount: money,
});
const dealShipmentSchema = z.object({
  id,
  code: text,
  status: text,
  deliveryBatchSeq: count,
  handedOverAt: text,
  outcomeAt: text,
});
const dealInvoiceSchema = z.object({
  id,
  code: text,
  symbol: text,
  invoiceNumber: count,
  issueDate: text,
  grandTotal: money,
  currency: text,
  status: text,
});
const list = <T extends z.ZodType>(item: T) =>
  z
    .array(item)
    .nullish()
    .transform((items) => items ?? []);

/** One deal of `GET .../deals`: its counts and its documents as the customer may see them. */
export const chatDealSchema = z.object({
  key: id,
  label: text,
  messageCount: z.number().int().nonnegative().nullish(),
  lastSeq: count,
  quote: dealQuoteSchema.nullish(),
  order: dealOrderSchema.nullish(),
  contract: dealContractSchema.nullish(),
  installments: dealInstallmentsSchema.nullish(),
  shipping: z
    .object({ deliveryBatches: z.number().int().nullish(), shipments: list(dealShipmentSchema) })
    .nullish(),
  invoices: list(dealInvoiceSchema),
  requests: list(z.object({ requestId: text, messageId: text, seq: z.number().int() })),
});

/** `GET /chat/me/conversations/{id}/deals`: only the deals the customer can see. */
export const chatDealsDtoSchema = z.object({
  conversationId: text,
  total: z.number().int().nonnegative().nullish(),
  untagged: z.number().int().nonnegative().nullish(),
  design: z.object({ key: z.string().nullish(), messageCount: count, lastSeq: count }).nullish(),
  deals: list(chatDealSchema),
});
