"use client";

import { ChevronLeft, PanelRightClose, PanelRightOpen } from "lucide-react";
import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { cn } from "@/lib/cn";

import { conversationStatusOf, waitingOnText } from "../labels";
import { isEnded } from "../selectors";
import { turnWordOf } from "../turn";

import { NameSkeleton } from "./chat-skeletons";
import { responseExpectationText } from "./response-expectation";
import { talkColumn } from "./talk-column";

import type { ChatConversation } from "../types";

/**
 * What to know of a talk's answer, in one line: that it is our turn, or by when the customer may expect us. Nothing when
 * it is theirs, which the list, the paper and the docket say; that a talk has ended is said at its foot.
 */
function stateOf(conversation: ChatConversation): string | null {
  if (conversation.mergedIntoId || isEnded(conversation.status)) return null;
  if (conversation.waitingOn === "CUSTOMER") return null;
  const expected = responseExpectationText(conversation);
  if (expected) return expected;
  if (conversation.status !== "ACTIVE") return conversationStatusOf(conversation).label;
  // A paper that waits for the customer says so itself, in the list and in the talk: "waiting for us" beside it would
  // read as the opposite.
  return turnWordOf(conversation) ? null : waitingOnText(conversation.waitingOn);
}

const tool =
  "text-ink-secondary hover:text-ink-primary absolute top-1/2 right-3 size-11 -translate-y-1/2 items-center justify-center transition-colors";

/** What the talk is about, who answers it, and what to expect: one line each. */
export function TalkHead({
  conversation,
  name,
  docketShown,
  onDocket,
  onDocketOver,
}: {
  conversation: ChatConversation;
  name: string;
  docketShown: boolean;
  /** Puts the docket away or back beside the talk. */
  onDocket: () => void;
  /** Lays the docket over the talk, in a window too narrow for both. */
  onDocketOver: () => void;
}) {
  // UX round 3 K11: never "online" beside "outside business hours"; the hours say what to expect.
  const online =
    conversation.agentOnline === true &&
    conversation.withinBusinessHours !== false &&
    !isEnded(conversation.status);
  const state = stateOf(conversation);
  const Panel = docketShown ? PanelRightClose : PanelRightOpen;
  const panel = docketShown ? "Ẩn hồ sơ đơn" : "Xem hồ sơ đơn";
  return (
    <header className="border-border-default relative border-b">
      <div className={cn(talkColumn, "flex items-center gap-1 py-3.5 pr-16 sm:pr-16")}>
        <Link
          href={STORE_ROUTES.chat.list}
          aria-label="Tất cả cuộc trò chuyện"
          className="text-ink-secondary hover:text-ink-primary -ml-3 flex size-11 shrink-0 items-center justify-center lg:hidden"
        >
          <ChevronLeft aria-hidden="true" className="size-6" />
        </Link>
        <div className="min-w-0 flex-1">
          <h1 title={name} className="text-sub truncate leading-tight font-semibold">
            {name || <NameSkeleton />}
          </h1>
          <p className="text-note text-ink-secondary mt-1 flex flex-wrap items-center gap-x-4">
            <span className="flex items-center gap-2">
              {online ? (
                <span aria-hidden="true" className="bg-positive size-2 shrink-0 rounded-full" />
              ) : null}
              {conversation.assignedAgentName ? (
                <span>
                  <span className="text-ink-primary font-semibold">
                    {conversation.assignedAgentName}
                  </span>
                  , nhân viên kinh doanh
                </span>
              ) : (
                "Chưa có người phụ trách"
              )}
              {online ? <span className="sr-only">Đang trực tuyến</span> : null}
            </span>
            {state ? <span className="tabular-nums">{state}</span> : null}
          </p>
        </div>
      </div>
      <button
        type="button"
        onClick={onDocket}
        aria-label={panel}
        title={panel}
        className={cn(tool, "hidden xl:flex")}
      >
        <Panel aria-hidden="true" className="size-5" />
      </button>
      <button
        type="button"
        onClick={onDocketOver}
        aria-label="Xem hồ sơ đơn"
        className={cn(tool, "flex xl:hidden")}
      >
        <PanelRightOpen aria-hidden="true" className="size-5" />
      </button>
    </header>
  );
}
