"use client";

import { MessageCircle } from "lucide-react";

import { CHAT_WITH_SALES, STORE_ROUTES } from "@/constants";
import { usePagePath } from "@/hooks/use-page-path";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { cn } from "@/lib/cn";

import { ChatUnreadBadge } from "@/features/chat/components/chat-entry";

import { Button } from "@/components/ui/button";

import { IntentLink } from "../intent-link";

interface ChatFabProps {
  /**
   * Background of the room kept free under the page on a phone, so it reads as part of what is
   * above it (the footer's surface) rather than a strip of another colour.
   */
  spaceClassName?: string | undefined;
}

/**
 * Pages that carry their own way to chat, where a floating button would be a third entry and cover
 * content (UI/UX 27/11, sf-02, sf-04, sf-10, sf-12): the chat itself (it would cover the composer);
 * the account area, whose rail and phone tab strip hold "Chat tư vấn" (the pager's "Sau", the
 * contract steps sat under the button); a design project, with its own "Chat tư vấn" and a sticky
 * bar at the bottom.
 */
export function hidesChatFab(pathname: string | null | undefined): boolean {
  if (!pathname) return false;
  const under = (root: string) => pathname === root || pathname.startsWith(`${root}/`);
  return (
    under(STORE_ROUTES.chat.list) ||
    under(STORE_ROUTES.account.home) ||
    under("/credit-requests") ||
    // One project, not the list of projects.
    pathname.startsWith(`${STORE_ROUTES.design.projects}/`)
  );
}

/**
 * Floating shortcut to sales chat on a phone, with the unread badge; from `sm` up the header has the link. Hidden
 * where the page has its own chat entry ({@link hidesChatFab}), and for a visitor, whom the chat would send to the
 * login page.
 *
 * On a phone the button sits over the right edge of the content (an order line's amount on a
 * 375px screen), so the page ends with as much room as the button takes (48px + its 20px offset,
 * plus a margin): scrolled to the bottom, the last content is never under it. The room comes and
 * goes with the button, so the chat pages keep their full height.
 */
export function ChatFab({ spaceClassName }: ChatFabProps) {
  const pathname = usePagePath();
  const signedIn = useSignedIn();
  // The chat needs a session: a visitor on a public page would be sent to the login page.
  if (signedIn !== true || hidesChatFab(pathname)) return null;

  return (
    <>
      <div
        aria-hidden="true"
        data-chat-fab-space
        className={cn("h-20 sm:hidden", spaceClassName)}
      />
      <div className="fixed right-5 bottom-5 z-50 sm:hidden">
        <Button asChild size="icon" variant="secondary" className="size-12 rounded-full shadow-lg">
          <IntentLink href={STORE_ROUTES.chat.list} aria-label={CHAT_WITH_SALES}>
            <MessageCircle className="size-5" />
          </IntentLink>
        </Button>
        <ChatUnreadBadge />
      </div>
    </>
  );
}
