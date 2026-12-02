"use client";

import Link from "next/link";
import { ChevronRight, MessageCircle } from "lucide-react";

import { STORE_ROUTES } from "@/constants";

import { Alert } from "@/components/shared";

import { CHAT_MESSAGE_BY_CODE } from "../labels";
import { CHAT_PAGE_SIZE, useMyConversations } from "../queries";
import { conversationTitle } from "../selectors";

/**
 * 409 CHAT_TOO_MANY_OPEN_CONVERSATIONS (CHAT-HOP-DONG D2): the customer already has as many open general
 * conversations as allowed, so the screen lists them to continue one. Their names come from the list the chat area
 * already reads; an id the first page does not hold is still a link.
 */
export function OpenConversationsNotice({ ids }: { ids: readonly string[] }) {
  const list = useMyConversations({ page: 1, size: CHAT_PAGE_SIZE });
  const byId = new Map((list.data?.items ?? []).map((row) => [row.id, row]));
  return (
    <div role="alert" className="space-y-2">
      <Alert
        tone="warning"
        title={
          ids.length > 0
            ? `Bạn đang có ${ids.length} cuộc trò chuyện chưa xong.`
            : "Bạn đang có nhiều cuộc trò chuyện chưa xong."
        }
      >
        {CHAT_MESSAGE_BY_CODE.CHAT_TOO_MANY_OPEN_CONVERSATIONS}
      </Alert>
      {ids.length > 0 ? (
        <ul aria-label="Cuộc trò chuyện chưa xong" className="space-y-1">
          {ids.map((id, index) => {
            const row = byId.get(id);
            return (
              <li key={id}>
                <Link
                  href={STORE_ROUTES.chat.detail(id)}
                  className="border-border-default bg-bg-surface hover:bg-bg-subtle focus-visible:ring-accent flex min-h-11 items-center gap-3 rounded-[var(--r-md)] border px-3 py-2 text-sm focus-visible:ring-2 focus-visible:outline-none"
                >
                  <MessageCircle aria-hidden className="text-accent size-4 shrink-0" />
                  <span className="text-ink-primary min-w-0 flex-1 truncate font-medium">
                    {row ? conversationTitle(row) : `Cuộc trò chuyện ${index + 1}`}
                  </span>
                  <ChevronRight aria-hidden className="text-ink-tertiary size-4 shrink-0" />
                </Link>
              </li>
            );
          })}
        </ul>
      ) : null}
    </div>
  );
}
