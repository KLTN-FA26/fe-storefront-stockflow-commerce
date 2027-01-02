"use client";

import { PERM } from "@/lib/auth/permission-codes";
import { useHasPermission } from "@/lib/auth/my-permissions";
import { useSignedIn } from "@/lib/auth/use-signed-in";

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

/** The count over a way into the chat (the floating button), in the colours of `UnreadMark`. */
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
