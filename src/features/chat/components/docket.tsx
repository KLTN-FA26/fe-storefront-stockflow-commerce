"use client";

import { X } from "lucide-react";
import { useEffect, useRef } from "react";

import { onTone } from "@/constants/tones";

import { cn } from "@/lib/cn";

import { dealOfContexts, dealsInOrder } from "../deal-selectors";

import css from "./chat-table.module.css";
import { DocketSkeleton } from "./chat-skeletons";
import { DocketChoice } from "./docket-choice";
import { DocketDeal } from "./docket-deal";
import { DocketLinks } from "./docket-links";
import { DocketStart } from "./docket-start";
import { GeneralQuoteRequest } from "./general-quote-request";

import type { Ask } from "../asks";
import type { ChatThreadProps } from "../thread-types";
import type { ChatConversation, ChatDeal, ChatDeals, ChatMessage } from "../types";
import type { JumpTo } from "./docket-asks";

export interface DocketProps extends Omit<ChatThreadProps, "conversationId"> {
  conversation: ChatConversation;
  /** What the talk is called at its head: the docket does not say it again. */
  talkName: string;
  deals: ChatDeals | undefined;
  /** The deals are still being read. */
  reading: boolean;
  filter: string | null;
  onFilter: (key: string | null) => void;
  timeline: readonly ChatMessage[];
  asks: readonly Ask[];
  contractOrders: Readonly<Record<string, string>>;
  onJump: JumpTo;
  onFile?: (() => void) | undefined;
  /** It lies over the talk: the window is too narrow for both. */
  over: boolean;
  onClose: () => void;
  className?: string;
}

/**
 * The deal the docket opens at: the one chosen, else one that waits for the customer, else the one spoken of last. A
 * talk without tagged messages is still about the order or the quote it was opened from.
 */
function dealShown(
  deals: readonly ChatDeal[],
  filter: string | null,
  asks: readonly Ask[],
): ChatDeal | undefined {
  const byKey = (key: string | null | undefined) => deals.find((deal) => deal.key === key);
  const latest = dealsInOrder(deals).sort((a, b) => (b.lastSeq ?? 0) - (a.lastSeq ?? 0))[0];
  return byKey(filter) ?? byKey(asks.find((ask) => byKey(ask.deal))?.deal) ?? latest;
}

/** Laid over the talk it takes the keyboard with it, and gives it back to where it was called from. */
function useKeyboardOver(over: boolean) {
  const way = useRef<HTMLButtonElement>(null);
  useEffect(() => {
    if (!over) return;
    const from = document.activeElement;
    way.current?.focus();
    return () => {
      if (from instanceof HTMLElement) from.focus({ preventScroll: true });
    };
  }, [over]);
  return way;
}

/**
 * The order's docket beside the talk: its goods, how far it has come, the one thing the customer has to do next, and its
 * papers. Several deals lie side by side in it; without any it says what may be sent here.
 */
export function Docket({
  conversation,
  talkName,
  deals,
  reading,
  filter,
  onFilter,
  timeline,
  asks,
  contractOrders,
  onJump,
  onFile,
  over,
  onClose,
  renderProjectActions,
  renderGeneralQuote,
  className,
}: DocketProps) {
  const way = useKeyboardOver(over);
  const known = deals?.deals ?? [];
  const attached = dealOfContexts(conversation.contexts);
  const deal = dealShown(known, filter, asks) ?? attached;
  const all = known.length > 0 || !deal ? known : [deal];
  const own = all.length === 1 ? asks : asks.filter((ask) => ask.deal === deal?.key);
  // A chosen deal is read by itself: the marks on the others say where more is waiting.
  const others = (filter ? own : asks).filter((ask) => ask !== own[0]);
  const { project } = conversation;
  const quote = project ? (
    renderProjectActions?.(project.id, conversation.id)
  ) : renderGeneralQuote ? (
    <GeneralQuoteRequest renderGeneralQuote={renderGeneralQuote} />
  ) : null;
  const links = (
    <DocketLinks
      conversation={conversation}
      talkName={talkName}
      deals={all}
      shown={deal}
      timeline={timeline}
      contractOrders={contractOrders}
    />
  );
  return (
    <aside
      {...onTone("moss")}
      aria-label="Hồ sơ đơn"
      onKeyDown={(event) => {
        if (over && event.key === "Escape") onClose();
      }}
      className={cn(
        css.inks,
        "bg-bg-surface text-ink-primary flex-col overflow-y-auto overscroll-contain",
        className,
      )}
    >
      <button
        ref={way}
        type="button"
        onClick={onClose}
        className="text-note mx-4 mt-2 flex min-h-11 shrink-0 items-center gap-2 self-start px-2 font-semibold xl:hidden"
      >
        <X aria-hidden="true" className="size-5" />
        Về cuộc trò chuyện
      </button>
      {reading && attached ? (
        <DocketSkeleton />
      ) : deal ? (
        <DocketDeal
          deal={deal}
          deals={all}
          own={own}
          others={others}
          talkName={talkName}
          timeline={timeline}
          onJump={onJump}
          choice={
            deals ? (
              <DocketChoice
                deals={deals}
                filter={filter}
                shown={deal.key}
                waiting={new Set(asks.map((ask) => ask.deal))}
                onFilter={onFilter}
              />
            ) : null
          }
        >
          {links}
          {quote ? <div className="pt-3">{quote}</div> : null}
        </DocketDeal>
      ) : (
        <DocketStart quote={quote} onFile={onFile}>
          {links}
        </DocketStart>
      )}
    </aside>
  );
}
