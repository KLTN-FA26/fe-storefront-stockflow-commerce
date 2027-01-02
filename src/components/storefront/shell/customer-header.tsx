"use client";

import { deskPlaceAt } from "@/constants/desk-pages";
import { STORE_ROUTES } from "@/constants/routes";
import { useMediaQuery } from "@/hooks/use-media-query";
import { usePagePath } from "@/hooks/use-page-path";
import { cn } from "@/lib/cn";

import { NotificationBell } from "@/features/notification";

import { HeaderLinks } from "./header-links";
import { HeaderSearch } from "./header-search";
import { headerColumn } from "./header-style";
import { mainLinks } from "./nav-config";
import { isCurrentPath } from "./nav-link";

export { AccountMenu } from "./account-menu";

const mainHrefs = mainLinks.map((link) => link.href);

/** The first row has room for the search beside the public pages from here up; below it the second row holds it. */
const WIDE = "(min-width: 80rem)";

/**
 * Whether the page has the search of the goods: the chat has one of its own for its conversations, and two fields close
 * together would each be taken for the other.
 */
const useSearchHere = () => !isCurrentPath(usePagePath(), STORE_ROUTES.chat.list);

/** In the first row: the search on a wide window (owner, 02/01/2027), then the customer's notifications. */
export function CustomerActions() {
  const wide = useMediaQuery(WIDE);
  const search = useSearchHere();
  return (
    <>
      {wide && search ? <HeaderSearch className="mr-2 md:h-10 md:w-64 min-[88rem]:w-80" /> : null}
      <NotificationBell />
    </>
  );
}

/**
 * The header's second row: the places of the customer's own work (constants/desk-pages.ts), and the search where the
 * first row has no room for it. A phone has the menu for the links.
 */
export function CustomerRow() {
  const place = deskPlaceAt(usePagePath());
  const wide = useMediaQuery(WIDE);
  const search = useSearchHere();
  return (
    <div className={cn(headerColumn, "flex h-full items-center gap-6 lg:gap-9")}>
      {search && !wide ? <HeaderSearch className="md:h-9 md:max-w-md" /> : null}
      <nav
        aria-label="Đặt in"
        className="hidden h-full items-center gap-5 max-xl:ml-auto md:flex lg:gap-7"
      >
        <HeaderLinks links={mainLinks} siblings={mainHrefs} place={place} />
      </nav>
    </div>
  );
}
