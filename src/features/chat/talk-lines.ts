import { settledLineOf } from "./settled";
import { sameDay } from "./when";

import type { Outgoing } from "./outgoing";
import type { ChatMessage } from "./types";

interface Line {
  /** Kept from the moment it is written: the BE's copy takes the place of the one on its way without a blink. */
  key: string;
  /** When it opens a day of the talk, any moment of that day. */
  day: string | null;
  /** The day it stands under: what the line above says already. */
  under: string;
  /** A paper lying open. */
  open: boolean;
  /**
   * The first and the last of what one person said in one go, or of a stack of settled papers; a paper that still waits
   * for somebody stands alone.
   */
  first: boolean;
  last: boolean;
  /** The talk turns to another deal here. */
  turn: boolean;
}
export type TalkLine =
  | (Line & { message: ChatMessage; outgoing?: undefined })
  | (Line & { message?: undefined; outgoing: Outgoing });

/** Words of one person within this long of each other read as one. */
const RUN_GAP_MS = 5 * 60 * 1000;

interface Said {
  at: string;
  /** Who is speaking; null for what nobody says in words: a paper, a line of the system. */
  who: string | null;
  deal: string | null;
  /** A settled paper: one line, which says its own day. */
  settled: boolean;
  open?: boolean;
}

export const isPaper = (message: ChatMessage) => message.kind === "CARD" && Boolean(message.card);

const isSettled = (message: ChatMessage) =>
  isPaper(message) &&
  !message.deleted &&
  !!message.card &&
  settledLineOf(message.card, message.sentAt) !== null;

const ofMessage = (message: ChatMessage): Said => ({
  open: isPaper(message) && !message.deleted && !isSettled(message),
  at: message.sentAt,
  who:
    message.kind === "SYSTEM" || isPaper(message)
      ? null
      : message.senderType === "CUSTOMER"
        ? "customer"
        : `${message.senderType}:${message.senderName}`,
  deal: message.deal?.key ?? null,
  settled: isSettled(message),
});

/** Settled papers of one deal, one after the other however many days lie between them. */
const sameStack = (a: Said | undefined, b: Said | undefined) =>
  !!a?.settled && !!b?.settled && a.deal === b.deal;

const sameRun = (a: Said | undefined, b: Said | undefined) =>
  sameStack(a, b) ||
  (!!a?.who &&
    a.who === b?.who &&
    // Words tagged with no deal go on from what was just said.
    (a.deal === b.deal || !a.deal || !b.deal) &&
    Math.abs(Date.parse(b.at) - Date.parse(a.at)) <= RUN_GAP_MS &&
    sameDay(a.at, b.at));

/**
 * A delivery nobody took has a paper of its own: the shipment's word that came just before it would say the same twice.
 * It stays where somebody answered it, so the answer still leads to it.
 */
function withoutEchoes(timeline: readonly ChatMessage[]): readonly ChatMessage[] {
  const told = new Set(
    timeline.flatMap(({ card }) =>
      card?.view.type === "DELIVERY_FAILURE" ? [card.view.payload.shipmentCode] : [],
    ),
  );
  if (told.size === 0) return timeline;
  const answered = new Set(timeline.flatMap(({ replyTo }) => (replyTo ? [replyTo.id] : [])));
  return timeline.filter(
    ({ id, card }) =>
      card?.view.type !== "ORDER_STATUS" ||
      card.view.payload.status !== "DELIVERY_FAILED" ||
      !told.has(card.view.payload.shipmentCode) ||
      answered.has(id),
  );
}

/**
 * The talk line by line, what is on its way at its end, cut into days and into what each person said in one go. A stack
 * of settled papers is not cut by its days: each of its lines says its own.
 */
export function talkLinesOf(
  timeline: readonly ChatMessage[],
  outgoing: readonly Outgoing[],
): TalkLine[] {
  const lines = [
    ...withoutEchoes(timeline).map((message) => ({
      said: ofMessage(message),
      line: { key: message.clientMessageId ?? message.id, message },
    })),
    ...outgoing.map((item) => ({
      said: {
        at: item.at,
        who: "customer",
        deal: item.tag.deal ?? null,
        settled: false,
        open: false,
      } satisfies Said,
      line: { key: item.clientMessageId, outgoing: item },
    })),
  ];
  let deal: string | null = null;
  let day: string | null = null;
  return lines.map(({ said, line }, index) => {
    const before = lines[index - 1]?.said;
    const turn = said.deal !== null && said.deal !== deal;
    deal = said.deal ?? deal;
    const opens = !sameStack(before, said) && !(day && sameDay(day, said.at));
    if (opens) day = said.at;
    return {
      ...line,
      day: opens ? said.at : null,
      under: day ?? said.at,
      open: said.open ?? false,
      first: !sameRun(before, said),
      last: !sameRun(said, lines[index + 1]?.said),
      turn,
    } as TalkLine;
  });
}
