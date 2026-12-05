"use client";

import Link from "next/link";
import { ChevronLeft, Clock, Hourglass } from "lucide-react";
import type { ReactNode } from "react";

import { STORE_ROUTES } from "@/constants";

import { ToneBadge } from "@/components/storefront/tone-badge";
import { Tooltip, TooltipContent, TooltipProvider, TooltipTrigger } from "@/components/ui/tooltip";

import { conversationStatusOf, waitingOnShortText, waitingOnText } from "../labels";
import { conversationTitle, isEnded } from "../selectors";
import type { ChatConversation } from "../types";
import { responseExpectationShortText, responseExpectationText } from "./response-expectation";

interface ThreadHeaderProps {
  conversation: ChatConversation;
}

/**
 * Who the conversation waits on (D12.1). Every other status already says it in its label (D1), so only an ACTIVE
 * conversation, "Đang trao đổi", gets one: "Đang chờ Sale trả lời" when the customer's last message is unanswered.
 */
function waitingOf(conversation: ChatConversation): { short: string; full: string } | null {
  if (conversation.status !== "ACTIVE" || conversation.mergedIntoId) return null;
  const full = waitingOnText(conversation.waitingOn);
  if (!full) return null;
  return { full, short: waitingOnShortText(conversation.waitingOn) ?? full };
}

/**
 * A short muted label whose full sentence is the tooltip (owner rule: no sentence on screen). The sentence is also in
 * the label as `sr-only`, so a screen reader and a keyboard user get it without hovering.
 */
function Hint({ icon, short, full }: { icon: ReactNode; short: string; full: string }) {
  return (
    <Tooltip>
      <TooltipTrigger asChild>
        <span
          tabIndex={0}
          className="text-ink-secondary bg-bg-muted focus-visible:ring-accent inline-flex h-6 shrink-0 cursor-default items-center gap-1 rounded-full px-2 text-xs tabular-nums focus-visible:ring-2 focus-visible:outline-none"
        >
          {icon}
          <span aria-hidden>{short}</span>
          <span className="sr-only">{full}</span>
        </span>
      </TooltipTrigger>
      <TooltipContent side="bottom">{full}</TooltipContent>
    </Tooltip>
  );
}

/**
 * One row: subject, status and the Sale in charge (marked online only when the BE or the socket says so) on the left;
 * at the right end who is waited on and when Sales should answer, each a short label whose sentence is its tooltip. What the
 * conversation is about is the context panel's (`ThreadContextPanel`): the general conversation gathers every context
 * over time, and a header that listed them grew without limit.
 */
export function ThreadHeader({ conversation }: ThreadHeaderProps) {
  const status = conversationStatusOf(conversation);
  // UX round 3 K11: never "online" beside "outside business hours"; the hours say what to expect.
  const online = conversation.agentOnline === true && conversation.withinBusinessHours !== false;
  const ended = isEnded(conversation.status);
  const expectation = ended ? null : responseExpectationText(conversation);
  const expectationShort = ended ? null : responseExpectationShortText(conversation);
  const waiting = waitingOf(conversation);
  const title = conversationTitle(conversation);
  return (
    <TooltipProvider delayDuration={200}>
      <header className="flex min-h-8 items-center gap-3">
        <Link
          href={STORE_ROUTES.chat.list}
          aria-label="Tất cả cuộc trò chuyện"
          className="text-ink-secondary hover:text-ink-primary focus-visible:ring-accent -ml-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:outline-none lg:hidden"
        >
          <ChevronLeft aria-hidden className="size-5" />
        </Link>
        {/* Left: title (truncated first), status and the Sale in charge. Right end: the short hints. One row from
            `lg` up; on a narrower pane the hints wrap under the title rather than squeezing it away. */}
        <div className="flex min-w-0 flex-1 flex-wrap items-center gap-x-3 gap-y-1 lg:flex-nowrap">
          <div className="flex min-w-0 flex-1 items-center gap-2">
            <h1
              title={title}
              className="font-display text-ink-primary min-w-0 truncate text-base font-semibold"
            >
              {title}
            </h1>
            <ToneBadge
              label={status.label}
              tone={status.tone}
              size="sm"
              className="shrink-0 whitespace-nowrap"
            />
            <p className="text-ink-secondary ml-1 flex shrink-0 items-center gap-1.5 text-sm whitespace-nowrap">
              {online ? (
                <span
                  aria-hidden
                  title="Đang trực tuyến"
                  className="bg-positive size-2 shrink-0 rounded-full"
                />
              ) : null}
              {conversation.assignedAgentName ? (
                <>
                  <span>
                    <span className="text-ink-tertiary">Sale: </span>
                    {conversation.assignedAgentName}
                  </span>
                  {online ? <span className="sr-only"> · Đang trực tuyến</span> : null}
                </>
              ) : (
                "Chưa có Sale"
              )}
            </p>
          </div>
          {waiting || (expectation && expectationShort) ? (
            <div data-slot="thread-hints" className="ml-auto flex shrink-0 items-center gap-1.5">
              {waiting ? (
                <Hint
                  icon={<Hourglass aria-hidden className="size-3.5 shrink-0" />}
                  short={waiting.short}
                  full={waiting.full}
                />
              ) : null}
              {expectation && expectationShort ? (
                <Hint
                  icon={<Clock aria-hidden className="text-accent size-3.5 shrink-0" />}
                  short={expectationShort}
                  full={expectation}
                />
              ) : null}
            </div>
          ) : null}
        </div>
      </header>
    </TooltipProvider>
  );
}
