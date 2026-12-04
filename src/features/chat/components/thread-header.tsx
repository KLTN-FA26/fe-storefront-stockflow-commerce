"use client";

import Link from "next/link";
import { ChevronLeft } from "lucide-react";

import { STORE_ROUTES } from "@/constants";

import { ToneBadge } from "@/components/storefront/tone-badge";

import { conversationStatusOf, waitingOnText } from "../labels";
import { conversationTitle, isEnded } from "../selectors";
import type { ChatConversation } from "../types";
import { ResponseExpectation, responseExpectationText } from "./response-expectation";

interface ThreadHeaderProps {
  conversation: ChatConversation;
}

/**
 * The line under the agent: who the conversation waits on (D12.1). Every other status already says it in its label
 * (D1), so only an ACTIVE conversation, "Đang trao đổi", gets one: "Đang chờ Sale trả lời" when the customer's last
 * message is unanswered.
 */
function waitingLine(conversation: ChatConversation): string | null {
  if (conversation.status !== "ACTIVE" || conversation.mergedIntoId) return null;
  return waitingOnText(conversation.waitingOn);
}

/**
 * One compact block: subject, status, Sale in charge (marked online only when the BE or the socket says so) and when
 * Sales should answer. What the conversation is about is the context panel's (`ThreadContextPanel`): the general
 * conversation gathers every context over time, and a header that listed them grew without limit.
 */
export function ThreadHeader({ conversation }: ThreadHeaderProps) {
  const status = conversationStatusOf(conversation);
  // UX round 3 K11: never "online" beside "outside business hours"; the hours say what to expect.
  const online = conversation.agentOnline === true && conversation.withinBusinessHours !== false;
  const ended = isEnded(conversation.status);
  const expectation = !ended && responseExpectationText(conversation) !== null;
  const waiting = waitingLine(conversation);
  return (
    <header className="flex items-center gap-3">
      <Link
        href={STORE_ROUTES.chat.list}
        aria-label="Tất cả cuộc trò chuyện"
        className="text-ink-secondary hover:text-ink-primary focus-visible:ring-accent -ml-2 inline-flex size-11 shrink-0 items-center justify-center rounded-full focus-visible:ring-2 focus-visible:outline-none lg:hidden"
      >
        <ChevronLeft aria-hidden className="size-5" />
      </Link>
      <div className="min-w-0 flex-1 space-y-0.5">
        {/* The status reads as part of the title line, as a messaging app marks a thread; a long status (D1 words
            say who is waited on) wraps under the title rather than squeezing it away on a phone. */}
        <div className="flex min-w-0 flex-wrap items-start gap-x-2 gap-y-1">
          <h1 className="font-display text-ink-primary line-clamp-2 min-w-0 text-base font-semibold break-words sm:text-lg">
            {conversationTitle(conversation)}
          </h1>
          <span className="max-w-full min-w-0">
            <ToneBadge
              label={status.label}
              tone={status.tone}
              size="sm"
              className="h-auto min-h-6 max-w-full py-0.5 text-left whitespace-normal"
            />
          </span>
        </div>
        <p className="text-ink-secondary flex items-center gap-2 text-sm">
          {online ? (
            <span aria-hidden className="bg-positive size-2 shrink-0 rounded-full" />
          ) : null}
          {conversation.assignedAgentName
            ? `Sale phụ trách: ${conversation.assignedAgentName}${online ? " · Đang trực tuyến" : ""}`
            : "Đang chờ Sale nhận cuộc trò chuyện"}
        </p>
        {waiting ? <p className="text-ink-secondary text-xs">{waiting}</p> : null}
        {expectation ? (
          <ResponseExpectation
            className="text-xs"
            expectedResponseAt={conversation.expectedResponseAt}
            withinBusinessHours={conversation.withinBusinessHours}
          />
        ) : null}
      </div>
    </header>
  );
}
