"use client";

import Link from "next/link";
import { MessageCircle } from "lucide-react";

import { CHAT_WITH_SALES, STORE_ROUTES } from "@/constants";
import { usePagePath } from "@/hooks/use-page-path";
import { PERM } from "@/lib/auth/permission-codes";
import { useHasPermission } from "@/lib/auth/my-permissions";
import { useSignedIn } from "@/lib/auth/use-signed-in";

import { isCurrentPath } from "@/components/storefront/shell/nav-link";
import { UnreadMark } from "@/components/storefront/shell/unread-mark";

import { useChatUnread } from "../queries";
import { useChatUserQueueLive } from "../realtime";

/**
 * The unread messages of the signed-in customer (C14), 0 for a visitor: the one hook every chat entry uses, so the
 * badge is one query (L-1) and one subscription to the customer's queue, however many entries are on the page.
 */
export function useUnreadChatMessages(): number {
  const signedIn = useSignedIn();
  const canRead = useHasPermission(PERM.chatRead);
  const enabled = signedIn === true && canRead;
  const live = useChatUserQueueLive(enabled);
  const unread = useChatUnread(enabled, live);
  return unread.data?.messages ?? 0;
}

/** The header's chat entry with its unread badge. */
export function ChatHeaderLink({ className }: { className: string }) {
  const count = useUnreadChatMessages();
  const here = isCurrentPath(usePagePath(), STORE_ROUTES.chat.list);
  return (
    <Link
      href={STORE_ROUTES.chat.list}
      aria-current={here ? "page" : undefined}
      className={className}
      aria-label={count > 0 ? `${CHAT_WITH_SALES}, ${count} tin nhắn chưa đọc` : undefined}
    >
      <MessageCircle className="size-5" aria-hidden="true" />
      <span className="sr-only lg:not-sr-only lg:whitespace-nowrap">{CHAT_WITH_SALES}</span>
      <UnreadMark count={count} word />
    </Link>
  );
}

/** The same count over another way into the chat (the floating button on phones), in the colours of `UnreadMark`. */
export function ChatUnreadBadge() {
  const count = useUnreadChatMessages();
  if (count === 0) return null;
  return (
    <span
      role="status"
      aria-label={`${count} tin nhắn chưa đọc`}
      className="bg-print-brick text-stock-white pointer-events-none absolute -top-1 -right-1 flex min-h-5 min-w-5 items-center justify-center rounded-full px-1 text-[0.75rem] leading-none font-semibold tabular-nums"
    >
      {count > 99 ? "99+" : count}
    </span>
  );
}
