/**
 * The customer's sales chat (kltn-docs 16, WF-02 E1): BE views and request bodies.
 *
 * Wire shapes come from BE `chat/internal/service/ChatConversationView`, `ChatMessageView`,
 * `ChatMessagePage`, `ChatReadMarkerView` and `ChatRequests` (develop). The BE omits null fields
 * (`non_null`), so every field it may leave out is `.nullish()`. Enums stay strings: a status or a
 * card kind the FE does not know yet renders a neutral fallback instead of breaking the thread.
 */

import { z } from "zod";

import { pageResponseSchema } from "@/lib/api/page-response";
import { quoteDeliveryAddressDtoSchema } from "@/lib/domain/quote-delivery-address";

import { cardViewOf } from "./card-payloads";

const id = z.string().min(1);
const instant = z.string().min(1);

/** BE ConversationContext row; `label` and `status` only on the detail (C3), not on list rows. */
export const chatContextDtoSchema = z.object({
  id,
  kind: z.string(),
  refId: id,
  primary: z.boolean().nullish(),
  label: z.string().nullish(),
  status: z.string().nullish(),
  attachedAt: instant.nullish(),
});

/** D7 `mergedFrom[]`: a conversation merged into this one. */
export const chatMergedSourceDtoSchema = z.object({
  id,
  subject: z.string().nullish(),
  createdAt: instant.nullish(),
  mergedAt: instant.nullish(),
  lastSeq: z.number().int().nullish(),
});

export const chatAttachmentDtoSchema = z.object({
  id,
  fileName: z.string().nullish(),
  contentType: z.string().nullish(),
  sizeBytes: z.number().nullish(),
});

/** BE ChatMessageView.Card. Buttons are `customerActions` only; `staffActions` is never read. */
const chatCardDtoSchema = z
  .object({
    kind: z.string(),
    state: z.string(),
    payload: z.record(z.string(), z.unknown()).nullish(),
    updatedAt: instant.nullish(),
    customerActions: z.array(z.string()).nullish(),
  })
  .transform((card) => ({
    kind: card.kind,
    state: card.state,
    updatedAt: card.updatedAt ?? null,
    customerActions: card.customerActions ?? [],
    view: cardViewOf(card.kind, card.payload),
  }));

export const chatMessageDtoSchema = z.object({
  id,
  conversationId: id.nullish(),
  seq: z.number().int(),
  kind: z.string(),
  visibility: z.string().nullish(),
  senderType: z.string().nullish(),
  senderId: z.string().nullish(),
  senderName: z.string().nullish(),
  body: z.string().nullish(),
  clientMessageId: z.string().nullish(),
  card: chatCardDtoSchema.nullish(),
  attachments: z
    .array(chatAttachmentDtoSchema)
    .nullish()
    .transform((list) => list ?? []),
  sentAt: instant,
  editedAt: instant.nullish(),
  deleted: z.boolean().nullish(),
});

type ParsedMessage = z.infer<typeof chatMessageDtoSchema>;

/**
 * 16 BR-07: an internal note never reaches the customer. The BE filters them in SQL (plan B.4);
 * this drops one anyway, at the boundary, so no screen ever holds one.
 */
export const isCustomerVisible = (message: Pick<ParsedMessage, "kind" | "visibility">) =>
  message.kind !== "INTERNAL_NOTE" && message.visibility !== "STAFF";

export const chatConversationDtoSchema = z
  .object({
    id,
    subject: z.string().nullish(),
    status: z.string(),
    assignedAgentId: z.string().nullish(),
    assignedAgentName: z.string().nullish(),
    agentOnline: z.boolean().nullish(),
    firstResponseDueAt: instant.nullish(),
    firstRespondedAt: instant.nullish(),
    reopenUntil: instant.nullish(),
    continuedFromId: z.string().nullish(),
    createdAt: instant.nullish(),
    lastMessageAt: instant.nullish(),
    lastSeq: z.number().int().nullish(),
    unread: z.number().int().nullish(),
    lastMessage: chatMessageDtoSchema.nullish(),
    contexts: z
      .array(chatContextDtoSchema)
      .nullish()
      .transform((list) => list ?? []),
    withinBusinessHours: z.boolean().nullish(),
    expectedResponseAt: instant.nullish(),
    resolvedAt: instant.nullish(),
    canRate: z.boolean().nullish(),
    csatScore: z.number().int().nullish(),
    csatSubmittedAt: instant.nullish(),
    // Chat overhaul (§3.4). Every field is optional, so a BE without the overhaul still parses.
    /** D3: opened about no document; never changes afterwards. */
    general: z.boolean().nullish(),
    /** D12.1: who the conversation waits on (`SALES_CLAIM | SALES | CUSTOMER | INTERNAL | SUPERVISOR | NONE`). */
    waitingOn: z.string().nullish(),
    waitingSince: instant.nullish(),
    /** D7: this conversation was merged into that one; it is CLOSED and takes no message. */
    mergedIntoId: z.string().nullish(),
    /** D7, detail only: the conversations merged into this one, whose messages stay where they were written. */
    mergedFrom: z
      .array(chatMergedSourceDtoSchema)
      .nullish()
      .transform((list) => list ?? []),
    /** D2, only on C1's answer: "Chat với Sale" continued an open general conversation instead of opening one. */
    reused: z.boolean().nullish(),
  })
  .transform((conversation) => ({
    ...conversation,
    lastMessage:
      conversation.lastMessage && isCustomerVisible(conversation.lastMessage)
        ? conversation.lastMessage
        : null,
  }));

export const chatConversationPageDtoSchema = pageResponseSchema(chatConversationDtoSchema);

/** BE ChatMessagePage: `before` pages come newest first, `since` pages oldest first. */
export const chatMessagePageDtoSchema = z
  .object({
    items: z.array(chatMessageDtoSchema),
    nextBefore: z.number().int().nullish(),
    nextSince: z.number().int().nullish(),
    lastSeq: z.number().int().nullish(),
  })
  .transform((page) => ({ ...page, items: page.items.filter(isCustomerVisible) }));

export const chatReadMarkerDtoSchema = z.object({
  conversationId: z.string().nullish(),
  seq: z.number().int(),
  at: instant.nullish(),
});

/** C14 `ChatMessageRepository.UnreadTotal`. */
export const chatUnreadDtoSchema = z.object({
  conversations: z.number().int().nonnegative(),
  messages: z.number().int().nonnegative(),
});

export const chatDownloadLinkDtoSchema = z.object({
  url: z.string().min(1),
  expiresAt: instant.nullish(),
});

/* ── Request bodies (ChatRequests) ──────────────────────────────────────── */

/** C5/C12: 1..4000 characters after trimming (BE "A message is at most 4000 characters"). */
export const CHAT_TEXT_MAX = 4000;
/** C10 RATE / C11: comment at most 2000 characters. */
export const CHAT_COMMENT_MAX = 2000;
/** C10 REQUEST_CHANGES: the quote's feedback is 1–2000 characters (plan A.1 change-request). */
export const QUOTE_FEEDBACK_MAX = 2000;

/** The documents a customer may open a conversation about (BE ContextKind, the customer's subset). */
export const CHAT_CONTEXT_KINDS = [
  "PRODUCT",
  "CUSTOMER_SKU",
  "DESIGN",
  "DESIGN_PROJECT",
  "QUOTE",
  "ORDER",
  "CONTRACT",
] as const;
export const chatContextKindSchema = z.enum(CHAT_CONTEXT_KINDS);

/** BE DB CHECK `ck_message_client_id`: `^[A-Za-z0-9._:-]{1,64}$`. */
export const clientMessageIdSchema = z.string().regex(/^[A-Za-z0-9._:-]{1,64}$/);

export const chatTextSchema = z
  .string()
  .trim()
  .min(1, "Vui lòng nhập nội dung tin nhắn.")
  .max(CHAT_TEXT_MAX, `Tin nhắn tối đa ${CHAT_TEXT_MAX} ký tự.`);

/** D2: the subject of a new general conversation, 3–120 characters after trimming (BE `refusal.chat.subjectRequired`). */
export const CHAT_SUBJECT_MIN = 3;
export const CHAT_SUBJECT_MAX = 120;
export const chatSubjectSchema = z
  .string()
  .trim()
  .min(CHAT_SUBJECT_MIN, `Chủ đề cần ít nhất ${CHAT_SUBJECT_MIN} ký tự.`)
  .max(CHAT_SUBJECT_MAX, `Chủ đề tối đa ${CHAT_SUBJECT_MAX} ký tự.`);

/**
 * C1. 16 BR-02: the customer names a document only here, as kind + id together or neither. D2: `fresh` always opens
 * a new general conversation, so it names no document and needs a subject.
 */
export const openConversationInputSchema = z
  .object({
    subject: z.string().trim().max(300).optional(),
    contextKind: chatContextKindSchema.optional(),
    contextId: z.string().trim().min(1).optional(),
    text: chatTextSchema.optional(),
    clientMessageId: clientMessageIdSchema.optional(),
    fresh: z.boolean().optional(),
  })
  .refine((input) => (input.contextKind === undefined) === (input.contextId === undefined), {
    message: "Ngữ cảnh cần cả loại chứng từ và mã chứng từ.",
    path: ["contextId"],
  })
  .refine((input) => input.fresh !== true || input.contextKind === undefined, {
    message: "Cuộc trò chuyện mới theo chủ đề không gắn chứng từ.",
    path: ["fresh"],
  })
  .refine((input) => input.fresh !== true || chatSubjectSchema.safeParse(input.subject).success, {
    message: `Chủ đề cần từ ${CHAT_SUBJECT_MIN} đến ${CHAT_SUBJECT_MAX} ký tự.`,
    path: ["subject"],
  });

/** The "Cuộc trò chuyện mới" form (D2): a required subject and an optional first message. */
export const newTopicInputSchema = z.object({
  subject: chatSubjectSchema,
  text: z.string().trim().max(CHAT_TEXT_MAX, `Tin nhắn tối đa ${CHAT_TEXT_MAX} ký tự.`),
});

/** 409 CHAT_TOO_MANY_OPEN_CONVERSATIONS `details` (D2): the customer's open general conversations. */
export const tooManyOpenDetailsSchema = z.object({
  openConversationIds: z
    .array(id)
    .nullish()
    .transform((ids) => ids ?? []),
});

export const sendTextInputSchema = z.object({
  text: chatTextSchema,
  clientMessageId: clientMessageIdSchema,
});

/**
 * What the QUOTE card's acceptance dialog reads from `GET /quotes/{id}` (BE QuoteResponse): the card payload
 * (B.7.3) has neither whether each line may still be bought, nor the design printed on it, nor the fee lines
 * and the money breakdown (the shipping fee among them, VC-1), nor the delivery address the fee was priced
 * for. Only what the dialog shows; the quote page parses the whole response.
 */
export const quotePricingDtoSchema = z.object({
  id,
  lines: z.array(
    z.object({
      id,
      lineNo: z.number().int(),
      sku: z.string(),
      // The design printed on the goods and its preview image, as on the quote page (SF#67).
      designName: z.string().nullish(),
      previewUrl: z.string().nullish(),
      unitsPerCarton: z.number().int().nullish(),
      // WF-02 FE-1: whether the SKU may still be bought (PURCHASABLE, PRODUCT_DISCONTINUED, …);
      // null on a legacy line.
      purchasability: z.string().nullish(),
    }),
  ),
  // BE QuoteResponse.Fee: each fee line by kind (PLATE_FEE, SHIPPING_FEE…), amount before VAT.
  fees: z
    .array(
      z.object({
        id: z.string().nullish(),
        kind: z.string().nullish(),
        amount: z.number().nullish(),
      }),
    )
    .nullish()
    .transform((fees) => fees ?? []),
  // BE QuoteResponse.proposed: goods, fees, VAT and the total with it; a part not known yet is absent.
  proposed: z
    .object({
      subtotal: z.number().nullish(),
      fees: z.number().nullish(),
      tax: z.number().nullish(),
      total: z.number().nullish(),
    })
    .nullish(),
  // VC-8: the delivery address the offer was priced for; accepting confirms it. Absent on an older quote.
  deliveryAddress: quoteDeliveryAddressDtoSchema.nullish(),
});

/**
 * C10 ACCEPT: the quote as proposed. The BE still takes `cartons` per line id, a line left out at its
 * proposed cartons, and refuses any other quantity (VC-16, QUOTE_ACCEPTANCE_CARTONS_FIXED), so none is sent.
 */
export const acceptQuoteInputSchema = z.object({
  version: z.number().int().nonnegative(),
});

/** C10 REQUEST_CHANGES: the note is required (BE refusal.chat.changesNote). */
export const requestChangesInputSchema = z.object({
  version: z.number().int().nonnegative(),
  note: z
    .string()
    .trim()
    .min(1, "Vui lòng ghi rõ nội dung cần sửa.")
    .max(QUOTE_FEEDBACK_MAX, `Ghi chú tối đa ${QUOTE_FEEDBACK_MAX} ký tự.`),
});

/** C10 REQUEST_REPRINT: the note is required (BE refusal.chat.reprintNote). */
export const requestReprintInputSchema = z.object({
  note: z
    .string()
    .trim()
    .min(1, "Vui lòng ghi rõ điểm cần in lại.")
    .max(QUOTE_FEEDBACK_MAX, `Ghi chú tối đa ${QUOTE_FEEDBACK_MAX} ký tự.`),
});

/** C11 / C10 RATE: 1–5 stars, an optional comment. */
export const rateInputSchema = z.object({
  score: z.number().int().min(1, "Vui lòng chọn số sao.").max(5),
  comment: z
    .string()
    .trim()
    .max(CHAT_COMMENT_MAX, `Nhận xét tối đa ${CHAT_COMMENT_MAX} ký tự.`)
    .optional(),
});

/* ── Attachments (plan B.8, BE FileCategory.CHAT_ATTACHMENT) ─────────────── */

export const CHAT_FILE_TYPES = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "application/pdf",
] as const;
export const CHAT_FILE_MAX_BYTES = 20 * 1024 * 1024;
export const CHAT_FILE_ACCEPT = CHAT_FILE_TYPES.join(",");

/** Why a file cannot be sent, checked before upload; null when it can. The BE checks again. */
export function chatFileProblem(file: Pick<File, "type" | "size">): string | null {
  if (!(CHAT_FILE_TYPES as readonly string[]).includes(file.type)) {
    return "Chỉ gửi được ảnh JPEG, PNG, WebP hoặc file PDF.";
  }
  if (file.size === 0) return "File rỗng, vui lòng chọn file khác.";
  if (file.size > CHAT_FILE_MAX_BYTES) return "File vượt quá 20 MB, vui lòng chọn file nhỏ hơn.";
  return null;
}
