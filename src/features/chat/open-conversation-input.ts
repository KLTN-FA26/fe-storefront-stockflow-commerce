/**
 * C1's request bodies: "Chat với Sale" (optionally about one of the customer's documents) and the chat overhaul's
 * "Cuộc trò chuyện mới" (D2, `fresh`). Validated before they leave; the BE checks again.
 */

import { z } from "zod";

import {
  CHAT_SUBJECT_MAX,
  CHAT_SUBJECT_MIN,
  chatSubjectSchema,
} from "./conversation-overhaul-schemas";
import {
  CHAT_TEXT_MAX,
  chatContextKindSchema,
  chatTextSchema,
  clientMessageIdSchema,
} from "./schemas";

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
