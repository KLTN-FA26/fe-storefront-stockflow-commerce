"use client";

import { deskPlaceAt } from "@/constants/desk-pages";
import { STORE_ROUTES } from "@/constants/routes";
import { usePagePath } from "@/hooks/use-page-path";
import { cn } from "@/lib/cn";

import { ChatHeaderLink } from "@/features/chat/components/chat-entry";
import { NotificationBell } from "@/features/notification";

import { HeaderLinks } from "./header-links";
import { HeaderSearch } from "./header-search";
import { headerAction, headerActionHere, headerColumn } from "./header-style";
import { mainLinks } from "./nav-config";
import { isCurrentPath } from "./nav-link";

export { AccountMenu } from "./account-menu";

const mainHrefs = mainLinks.map((link) => link.href);

/** The customer's chat and notifications, beside the account entry. */
export function CustomerActions() {
  return (
    <>
      <ChatHeaderLink className={cn(headerAction, headerActionHere, "hidden sm:inline-flex")} />
      <NotificationBell />
    </>
  );
}

/**
 * The header's second row: the search and the four places of the customer's own work (constants/desk-pages.ts). A phone
 * has the menu for the links. The chat has a search of its own for its conversations, right under this one: two fields
 * one above the other would each be taken for the other.
 */
export function CustomerRow() {
  const pathname = usePagePath();
  const place = deskPlaceAt(pathname);
  const inChat = isCurrentPath(pathname, STORE_ROUTES.chat.list);
  return (
    <div className={cn(headerColumn, "flex h-full items-center gap-6 lg:gap-9")}>
      {inChat ? null : <HeaderSearch className="md:h-9 md:max-w-md" />}
      <nav
        aria-label="Đặt in"
        className="ml-auto hidden h-full items-center gap-5 md:flex lg:gap-7"
      >
        <HeaderLinks links={mainLinks} siblings={mainHrefs} place={place} />
      </nav>
    </div>
  );
}
