"use client";

import { CornerUpLeft } from "lucide-react";
import Link from "next/link";
import { parseAsString, useQueryState } from "nuqs";

import { STORE_ROUTES } from "@/constants";

import { cn } from "@/lib/cn";

import { lastLineOf } from "../selectors";
import { talkNameOf } from "../talk-name";
import { turnWordOf } from "../turn";
import { rowTime } from "../when";

import { NameSkeleton } from "./chat-skeletons";
import css from "./chat-table.module.css";
import { TalkPicture, useTalkGoods } from "./talk-picture";
import { TurnTag } from "./turn-tag";

import type { ChatConversation } from "../types";

/** The rows of the list, whatever they lead to: a picture, a name, a line. */
export const rowShape =
  "group relative isolate flex min-h-[5.5rem] scroll-my-4 items-center gap-3.5 py-3 pr-5 pl-6 focus-visible:rounded-[var(--r-md)] focus-visible:-outline-offset-2 before:absolute before:inset-x-2 before:inset-y-0 before:-z-10 before:rounded-[var(--r-md)]";
/** The shade of a row on the green, under the pointer or, for what is no sheet of paper, while it is on screen. */
export const rowTint = (current = false) =>
  cn(
    "before:bg-bg-subtle before:transition-opacity",
    !current && "before:opacity-0 hover:before:opacity-100",
  );

export function UnreadCount({ count, className }: { count: number; className?: string }) {
  if (count <= 0) return null;
  return (
    <span
      aria-label={`${count} tin nhắn chưa đọc`}
      className={cn(
        "bg-ink-primary text-ink-inverse text-note flex h-6 min-w-6 shrink-0 items-center justify-center rounded-full px-1.5 leading-none font-semibold tabular-nums",
        className,
      )}
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}

/**
 * One conversation: its goods, what it is called, the last thing said, when, and a word when it waits for the customer.
 * The `open` one is the tab of the sheet it is read on. In a narrow list the name has its line to itself: the day stands
 * beside the last words, the unread count on the picture.
 */
export function TalkRow({
  conversation,
  open = false,
}: {
  conversation: ChatConversation;
  open?: boolean;
}) {
  const goods = useTalkGoods(conversation);
  // The page of the list is kept: the row stands on it still when its conversation is open.
  const [page] = useQueryState("page", parseAsString);
  const href = STORE_ROUTES.chat.detail(conversation.id);
  const last = lastLineOf(conversation.lastMessage);
  const turn = turnWordOf(conversation);
  const unread = open ? 0 : (conversation.unread ?? 0);
  return (
    <Link
      href={page ? `${href}?page=${encodeURIComponent(page)}` : href}
      aria-current={open ? "page" : undefined}
      className={cn(rowShape, open ? cn(css.leaf, "text-ink-primary z-10") : rowTint())}
    >
      {open ? (
        <span data-open-sheet="" aria-hidden="true" className={cn(css.tab, "-z-10")} />
      ) : null}
      <TalkPicture conversation={conversation} />
      <span className="@container relative min-w-0 flex-1">
        <span className="grid grid-cols-[minmax(0,1fr)_auto] items-baseline gap-x-3 gap-y-0.5">
          <span className="text-support col-span-2 truncate font-semibold @[15rem]:col-span-1">
            {talkNameOf(conversation, goods) || <NameSkeleton />}
          </span>
          {conversation.lastMessageAt ? (
            <time
              dateTime={conversation.lastMessageAt}
              className="text-note text-ink-secondary col-start-2 row-start-2 tabular-nums @[15rem]:row-start-1"
            >
              {rowTime(conversation.lastMessageAt)}
            </time>
          ) : null}
          <span
            className={cn(
              "text-note col-start-1 row-start-2 truncate",
              unread > 0
                ? "text-ink-primary font-medium"
                : "text-ink-secondary @[15rem]:col-span-2",
            )}
          >
            {last?.mine ? (
              <>
                <CornerUpLeft aria-hidden="true" className="mr-1 inline size-3.5 align-[-0.1em]" />
                <span className="sr-only">Quý khách: </span>
              </>
            ) : null}
            {last?.text ?? "Chưa có tin nhắn"}
          </span>
          <UnreadCount
            count={unread}
            className="self-center justify-self-end @max-[15rem]:absolute @max-[15rem]:-top-2.5 @max-[15rem]:-left-7 @[15rem]:col-start-2 @[15rem]:row-start-2"
          />
        </span>
        {turn ? <TurnTag className="mt-1.5">{turn}</TurnTag> : null}
      </span>
    </Link>
  );
}
