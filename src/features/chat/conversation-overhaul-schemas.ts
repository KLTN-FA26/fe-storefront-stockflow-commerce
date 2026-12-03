/**
 * What the chat overhaul adds to the customer's conversation view and to opening one (CHAT-HOP-DONG §3.4, D2, D7).
 * A leaf of `schemas.ts`: it imports nothing of the feature, so the conversation schema can spread its fields. Every
 * field is optional, so a BE without the overhaul still parses.
 */

import { z } from "zod";

const instant = z.string().min(1);

/** D7 `mergedFrom[]`: a conversation merged into this one. */
export const chatMergedSourceDtoSchema = z.object({
  id: z.string().min(1),
  subject: z.string().nullish(),
  createdAt: instant.nullish(),
  mergedAt: instant.nullish(),
  lastSeq: z.number().int().nullish(),
});

/** The overhaul's fields of BE ChatConversationView, spread into `chatConversationDtoSchema`. */
export const conversationOverhaulFields = {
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
};

/** D2: the subject of a new general conversation, 3–120 characters after trimming (BE `refusal.chat.subjectRequired`). */
export const CHAT_SUBJECT_MIN = 3;
export const CHAT_SUBJECT_MAX = 120;
export const chatSubjectSchema = z
  .string()
  .trim()
  .min(CHAT_SUBJECT_MIN, `Chủ đề cần ít nhất ${CHAT_SUBJECT_MIN} ký tự.`)
  .max(CHAT_SUBJECT_MAX, `Chủ đề tối đa ${CHAT_SUBJECT_MAX} ký tự.`);

/** 409 CHAT_TOO_MANY_OPEN_CONVERSATIONS `details` (D2): the customer's open general conversations. */
export const tooManyOpenDetailsSchema = z.object({
  openConversationIds: z
    .array(z.string().min(1))
    .nullish()
    .transform((ids) => ids ?? []),
});
