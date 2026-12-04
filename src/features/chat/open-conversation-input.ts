import { z } from "zod";

import { FLOW_TEXT } from "@/constants/chat-open-conversation-input-text";

import { chatContextKindSchema, chatTextSchema, clientMessageIdSchema } from "./schemas";

/**
 * C1's request bodies: "Chat với Sale" (optionally about one of the customer's documents) and the chat overhaul's
 * "Cuộc trò chuyện mới" (D2, `fresh`). Validated before they leave; the BE checks again.
 */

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
    message: FLOW_TEXT.openConversationInputText1,
    path: ["contextId"],
  });
