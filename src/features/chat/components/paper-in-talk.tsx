"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";

import { cn } from "@/lib/cn";

import { dayMonth, sameDay } from "../when";

import { CardView } from "./cards/card-view";
import { isDesignDeal, useDealGoods } from "./deal-tag";
import { GoodsWindows } from "./goods-windows";
import { TimeUnder } from "./time-under";

import type { Place } from "../asks";
import type { SettledLine } from "../settled";
import type { ChatCard, ChatMessage } from "../types";
import type { AnswerPaper } from "./cards/answer-in-words";

interface PaperInTalkProps {
  conversationId: string;
  message: ChatMessage;
  card: ChatCard;
  canAct: boolean;
  signedCopyAt?: string | null | undefined;
  supplement?: Place | undefined;
  onReply?: AnswerPaper | undefined;
  onJump?: ((place: Place) => void) | undefined;
}

function Paper({ message, ...paper }: PaperInTalkProps) {
  return (
    <>
      <CardView {...paper} messageId={message.id} body={message.body} />
      <TimeUnder at={message.sentAt} mine={message.senderType === "CUSTOMER"} />
    </>
  );
}

/**
 * A settled paper as one line of the talk; it opens again under it. The settled papers of a deal lie in one stack, with
 * its goods beside the first of them.
 */
function SettledPaper({
  line,
  first,
  last,
  under,
  ...paper
}: PaperInTalkProps & {
  line: SettledLine;
  first: boolean;
  last: boolean;
  under: string | undefined;
}) {
  const { message, card } = paper;
  const [open, setOpen] = useState(false);
  const panel = useId();
  const { goods } = useDealGoods(message.deal);
  const at = line.at ?? card.updatedAt ?? message.sentAt;
  const dated = !under || !sameDay(under, at);
  return (
    <div
      className={cn(
        "bg-bg-muted px-1.5",
        first && "rounded-t-[var(--r-md)] pt-1.5",
        last && "rounded-b-[var(--r-md)] pb-1.5",
      )}
    >
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen(!open)}
        className="hover:bg-bg-surface text-note flex min-h-11 w-full items-center gap-3 rounded-[var(--r-sm)] px-1.5 py-1.5 text-left tabular-nums transition-colors"
      >
        {!open && message.deal && !isDesignDeal(message.deal) ? (
          <span className="w-9 shrink-0">
            {first ? <GoodsWindows goods={goods} most={1} sizes="36px" className="size-9" /> : null}
          </span>
        ) : null}
        {/* The paper itself says it once it lies open. */}
        <span className={cn("min-w-0 flex-1 text-pretty", open && "sr-only")}>
          <span className="font-semibold">{line.kind}</span>
          {line.number ? ` ${line.number}` : null}
          <span className="text-ink-secondary">, {line.said.toLowerCase()}</span>
        </span>
        {dated || open ? (
          <time dateTime={at} className={cn("text-ink-secondary shrink-0", open && "flex-1")}>
            {dayMonth(at)}
          </time>
        ) : null}
        {open ? <span aria-hidden="true">Thu gọn</span> : null}
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "size-4 shrink-0 transition-transform motion-reduce:transition-none",
            open && "rotate-180",
          )}
        />
      </button>
      <div id={panel} hidden={!open} className="pt-1 pb-2">
        {open ? <Paper {...paper} /> : null}
      </div>
    </div>
  );
}

/**
 * A paper in the talk. One that waits for somebody lies open; one that is settled or was replaced (`line`) is a line
 * until the customer opens it.
 */
export function PaperInTalk({
  line,
  first = true,
  last = true,
  under,
  ...paper
}: PaperInTalkProps & {
  line: SettledLine | null;
  first?: boolean;
  last?: boolean;
  /** The day said over it: a settled paper of the same day does not say it again. */
  under?: string | undefined;
}) {
  return line ? (
    <SettledPaper {...paper} line={line} first={first} last={last} under={under} />
  ) : (
    <Paper {...paper} />
  );
}
