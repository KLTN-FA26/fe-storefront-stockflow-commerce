"use client";

import { MessageCircle } from "lucide-react";

import { CHAT_WITH_SALES, STORE_ROUTES } from "@/constants";
import { usePagePath } from "@/hooks/use-page-path";
import { useSignedIn } from "@/lib/auth/use-signed-in";
import { cn } from "@/lib/cn";

import { ChatUnreadBadge } from "@/features/chat/components/chat-entry";

import { IntentLink } from "../intent-link";

const isUnder = (pathname: string, root: string) =>
  pathname === root || pathname.startsWith(`${root}/`);

/** The chat itself, whose composer it would cover, and one project (not their list), with its own way to chat. */
const isHidden = (pathname: string) =>
  isUnder(pathname, STORE_ROUTES.chat.list) ||
  pathname.startsWith(`${STORE_ROUTES.design.projects}/`);

/** Here it would lie on the amounts and the steps of a narrow page (UI/UX 27/11); a phone's menu has the chat. */
const isHiddenOnPhone = (pathname: string) =>
  isUnder(pathname, STORE_ROUTES.account.home) || isUnder(pathname, "/credit-requests");

/**
 * The customer's way to the sales chat, at the lower right of the window on every page (owner, 02/01/2027), with what
 * is unread: its sign on a phone, its name too on a wider window. A visitor has none: the chat needs a session.
 *
 * The page ends with as much room as the button takes, so scrolled to the bottom its last words are never under it;
 * over a bar on the lower edge (`data-bottom-bar`) it stands higher.
 */
export function ChatFab({
  spaceClassName,
}: {
  /** The ground of that room: that of what is above it, the footer. */
  spaceClassName?: string | undefined;
}) {
  const pathname = usePagePath() ?? "";
  if (useSignedIn() !== true || isHidden(pathname)) return null;
  const phone = isHiddenOnPhone(pathname) && "max-sm:hidden";
  return (
    <>
      <div aria-hidden="true" data-chat-fab-space className={cn("h-20", phone, spaceClassName)} />
      <div
        className={cn(
          "fixed right-5 bottom-5 z-50 lg:right-6 lg:bottom-6 [body:has([data-bottom-bar])_&]:bottom-28",
          phone,
        )}
      >
        <IntentLink
          href={STORE_ROUTES.chat.list}
          className="bg-stock-ink text-stock-paper border-stock-paper/35 text-note flex size-12 items-center justify-center gap-2 rounded-full border font-semibold shadow-[var(--sh-leaf)] sm:w-auto sm:px-5"
        >
          <MessageCircle aria-hidden="true" className="size-5" />
          <span className="max-sm:sr-only">{CHAT_WITH_SALES}</span>
        </IntentLink>
        <ChatUnreadBadge />
      </div>
    </>
  );
}
