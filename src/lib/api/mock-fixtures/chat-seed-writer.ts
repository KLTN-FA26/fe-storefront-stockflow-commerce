/**
 * The hand that writes the trial talks of the chat mock: who says what, and at which hour. Times are given as a clock in
 * Vietnam on a day, so that our people answer in working hours whenever the trial is opened.
 *
 * Mock layer only.
 */

import { MOCK_AGENT, MOCK_CUSTOMER_NAME } from "./chat-seed";

import type { StoredAttachment, StoredConversation, StoredMessage } from "./chat";
import type { MockDeal } from "./chat-deals";
import type { MockOrder } from "./orders";

export type Payload = Record<string, unknown>;

export type Post = (
  c: StoredConversation,
  message: Omit<StoredMessage, "id" | "seq" | "sentAt" | "attachments" | "deleted"> &
    Partial<Pick<StoredMessage, "sentAt" | "attachments">>,
) => StoredMessage;

/** What the seeds need of the chat store and of the other mocks. */
export interface ChatSeedContext {
  customerId: string;
  at: Date;
  add: (c: StoredConversation) => void;
  post: Post;
  attach: (
    c: StoredConversation,
    kind: string,
    refId: string,
    label?: string,
    status?: string,
  ) => void;
  register: (deal: MockDeal) => void;
  /** An order as the order mock seeds it: every total, date and name of its papers comes from there. */
  order: (orderId: string) => MockOrder;
  /** A quote's card payload as the quote mock has it; null where the chat runs without that mock (tests). */
  quotePayload: (quoteId: string) => Payload | null;
  contractPayload: (orderId: string) => Payload | null;
}

export const HOUR = 3_600_000;
export const DAY = 24 * HOUR;
const VN = 7 * HOUR;

/** `time` ("09:40") in Vietnam on the day of `iso`, or `days` later. */
export function clock(iso: string, time: string, days = 0): string {
  const midnight = Math.floor((Date.parse(iso) + VN) / DAY) * DAY - VN;
  const [hours = 0, minutes = 0] = time.split(":").map(Number);
  return new Date(midnight + days * DAY + hours * HOUR + minutes * 60_000).toISOString();
}

const isSunday = (iso: string) => new Date(Date.parse(iso) + VN).getUTCDay() === 0;

/** `time` on the `back`-th working day (Monday to Saturday) before the day of `at`: never later than `at`. */
export function workday(at: Date, back: number, time: string): string {
  let days = 0;
  for (let left = back; left > 0;) {
    days -= 1;
    if (!isSunday(clock(at.toISOString(), time, days))) left -= 1;
  }
  return clock(at.toISOString(), time, days);
}

/** `time` on the day of `iso`, or on the Saturday before it when that is a Sunday. */
export const office = (iso: string, time: string): string =>
  clock(iso, time, isSunday(iso) ? -1 : 0);

/** `time` on the working day `days` days before `iso`, or on the Saturday before it. */
export const officeBefore = (iso: string, days: number, time: string): string =>
  office(clock(iso, time, -days), time);

/** `time` on the next working day after `iso`. */
export const officeAfter = (iso: string, time: string): string => {
  const next = clock(iso, time, 1);
  return isSunday(next) ? clock(iso, time, 2) : next;
};

/** A conversation with nothing said in it yet. */
export const emptyTalk = (
  id: string,
  customerId: string,
  fields: Partial<StoredConversation> & Pick<StoredConversation, "createdAt">,
): StoredConversation => ({
  id,
  customerId,
  status: "ACTIVE",
  agentOnline: true,
  assigned: true,
  contexts: [],
  messages: [],
  customerReadSeq: 0,
  general: false,
  ...fields,
});

type Tag = Partial<Pick<StoredMessage, "deal" | "replyToId">>;

export function talkWriter(
  ctx: Pick<ChatSeedContext, "customerId" | "post">,
  c: StoredConversation,
) {
  const customer = {
    visibility: "CUSTOMER" as const,
    senderType: "CUSTOMER" as const,
    senderId: ctx.customerId,
    senderName: MOCK_CUSTOMER_NAME,
  };
  const agent = {
    visibility: "CUSTOMER" as const,
    senderType: "AGENT" as const,
    senderId: MOCK_AGENT.id,
    senderName: MOCK_AGENT.name,
  };
  return {
    we: (body: string, sentAt: string, tag: Tag = {}) =>
      ctx.post(c, { ...agent, kind: "TEXT", body, sentAt, ...tag }),
    customer: (body: string, sentAt: string, tag: Tag = {}) =>
      ctx.post(c, { ...customer, kind: "TEXT", body, sentAt, ...tag }),
    /** What our people write to one another: kept, never shown to the customer. */
    note: (body: string, sentAt: string) =>
      ctx.post(c, { ...agent, visibility: "STAFF", kind: "INTERNAL_NOTE", body, sentAt }),
    /** Pictures or files from the customer, with or without words. */
    file: (attachments: StoredAttachment[], sentAt: string, body?: string, tag: Tag = {}) =>
      ctx.post(c, {
        ...customer,
        kind: "ATTACHMENT",
        attachments,
        sentAt,
        ...(body ? { body } : {}),
        ...tag,
      }),
    /**
     * A paper the BE posts for a document: a quote in the name of the one who sent it, the rest by itself. `state` is
     * the card's, OPEN while it is the latest word.
     */
    paper: (kind: string, payload: Payload, sentAt: string, state = "ACTED", body = "Chứng từ") =>
      ctx.post(c, {
        ...(kind === "QUOTE"
          ? agent
          : { visibility: "CUSTOMER" as const, senderType: "SYSTEM" as const }),
        kind: "CARD",
        body,
        card: { kind, state, payload },
        sentAt,
      }),
    /** Everything so far was read. */
    read: () => {
      c.customerReadSeq = c.messages.at(-1)?.seq ?? 0;
    },
  };
}
