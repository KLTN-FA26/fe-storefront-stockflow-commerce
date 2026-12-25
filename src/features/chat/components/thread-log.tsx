"use client";

import { ArrowDown } from "lucide-react";
import { useState } from "react";

import { cn } from "@/lib/cn";

import { isPaper, talkLinesOf } from "../talk-lines";
import { dayLine } from "../when";

import css from "./chat-table.module.css";
import { DealTag } from "./deal-tag";
import { MessageItem } from "./message-item";
import { OutgoingItem } from "./outgoing-item";
import { talkColumn } from "./talk-column";
import { useThreadScroll } from "./use-thread-scroll";

import type { Place } from "../asks";
import type { Outgoing } from "../outgoing";
import type { ChatMessage } from "../types";
import type { MessageItemProps } from "./message-item";
import type { ReactNode } from "react";

interface ThreadLogProps extends Pick<
  MessageItemProps,
  "conversationId" | "canAct" | "onTakeBack" | "agent" | "onReply" | "onJump"
> {
  timeline: readonly ChatMessage[];
  outgoing: readonly Outgoing[];
  onRetry: (clientMessageId: string) => void;
  onDrop: (clientMessageId: string) => void;
  /** CONTRACT card message id → when its signed copy was sent (`signedCopiesOf`). */
  signedCopies: Readonly<Record<string, string>>;
  /** CONTRACT card message id → the supplementary quote to be answered before it (`supplementsBeforeSigning`). */
  supplements?: Readonly<Record<string, Place>>;
  /** Names the deal wherever the talk turns to another one: there are several, and all of them are shown. */
  namesDeals: boolean;
  /** "Xem tin nhắn cũ hơn", the loading skeleton or error, the empty state: above or instead of the messages. */
  before?: ReactNode;
  status?: ReactNode;
  after?: ReactNode;
  /** The message just jumped to, marked for a moment. */
  flashId?: string | null | undefined;
}

/** The element of a message in the log, for a jump to it. */
export const messageElementId = (messageId: string) => `chat-message-${messageId}`;

function DayLine({ at }: { at: string }) {
  return (
    <p className="text-note text-ink-secondary pt-7 pb-4 text-center font-medium">{dayLine(at)}</p>
  );
}

/**
 * The messages (`role="log"`), scrolled to the newest only while the customer is at the end; otherwise a "Tin nhắn mới"
 * button takes them there (SF-UX-23).
 */
export function ThreadLog({
  timeline,
  outgoing,
  onRetry,
  onDrop,
  signedCopies,
  supplements = {},
  namesDeals,
  before,
  status,
  after,
  flashId,
  ...item
}: ThreadLogProps) {
  const newest = timeline.at(-1);
  const way = outgoing.at(-1);
  const { scroller, onScroll, unseen, toNewest } = useThreadScroll(
    newest
      ? {
          // One on its way counts as the newest: writing it takes the customer to the end at once.
          seq: newest.seq + outgoing.length,
          oldest: timeline[0]?.seq ?? 0,
          mine: Boolean(way) || newest.senderType === "CUSTOMER",
        }
      : null,
  );
  // What was there when the talk was opened stands still; only what comes after it moves in.
  const [opened, setOpened] = useState<number | null>(newest?.seq ?? null);
  if (opened === null && newest) setOpened(newest.seq);
  const lines = talkLinesOf(timeline, outgoing);
  const lastKey = lines.at(-1)?.key;

  return (
    <div className="relative flex min-h-0 flex-1 flex-col">
      <div
        ref={scroller}
        role="log"
        aria-label="Tin nhắn"
        tabIndex={0}
        onScroll={onScroll}
        className="min-h-0 flex-1 overflow-y-auto overscroll-contain focus-visible:-outline-offset-2"
      >
        <div className={cn(talkColumn, "flex min-h-full flex-col justify-end pb-4")}>
          {before}
          {status ??
            lines.map((line) => {
              const { message } = line;
              const late = opened !== null && (message ? message.seq > opened : true);
              const settled = message ? isPaper(message) : false;
              return (
                <div key={line.key}>
                  {line.day ? <DayLine at={line.day} /> : null}
                  <div
                    id={message ? messageElementId(message.id) : undefined}
                    data-open-paper={line.open ? "" : undefined}
                    className={cn(
                      "scroll-my-5 rounded-[var(--r-md)] outline-2 outline-offset-4 outline-transparent",
                      // What was said in one go lies close; the settled papers of a deal are one stack.
                      line.day ? undefined : line.first ? "mt-6" : settled ? undefined : "mt-1",
                      late && css.arrive,
                      message && flashId === message.id && css.found,
                    )}
                  >
                    {/* A paper shows its goods itself. */}
                    {namesDeals && line.turn && message?.deal && !isPaper(message) ? (
                      <p
                        className={cn(
                          "text-ink-secondary mb-2 flex",
                          message.senderType === "CUSTOMER" && "justify-end",
                        )}
                      >
                        <DealTag deal={message.deal} />
                      </p>
                    ) : null}
                    {message ? (
                      <MessageItem
                        {...item}
                        message={message}
                        signedCopyAt={signedCopies[message.id]}
                        supplement={supplements[message.id]}
                        under={line.under}
                        first={line.first}
                        last={line.last}
                        state={line.key === lastKey ? "đã gửi" : undefined}
                      />
                    ) : (
                      <OutgoingItem
                        item={line.outgoing}
                        last={line.last}
                        onRetry={() => onRetry(line.outgoing.clientMessageId)}
                        onDrop={() => onDrop(line.outgoing.clientMessageId)}
                      />
                    )}
                  </div>
                </div>
              );
            })}
          {after ? <div className="mt-6">{after}</div> : null}
        </div>
      </div>
      {unseen > 0 ? (
        <button
          type="button"
          onClick={() => {
            toNewest();
            // The button is gone with what it told of: the keyboard goes on in the talk.
            scroller.current?.focus({ preventScroll: true });
          }}
          className="bg-ink-primary text-ink-inverse text-note absolute bottom-4 left-1/2 flex min-h-11 -translate-x-1/2 items-center gap-2 rounded-[var(--r-sm)] px-4 font-semibold shadow-[var(--sh-md)]"
        >
          Tin nhắn mới
          <ArrowDown aria-hidden="true" className="size-4" />
        </button>
      ) : null}
    </div>
  );
}
