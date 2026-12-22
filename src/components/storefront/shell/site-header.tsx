import Link from "next/link";

import { BRAND } from "@/constants";
import { cn } from "@/lib/cn";

import {
  HeaderAccountLink,
  HeaderOpenAccountLink,
} from "@/features/auth/components/header-account-link";
import { ChatHeaderLink } from "@/features/chat/components/chat-entry";
import { NotificationBell } from "@/features/notification";
import { Logo } from "@/components/shared/Logo";
import { QuoteLink } from "@/components/storefront/quote-link";
import { ThemeToggle } from "@/components/storefront/theme-toggle";

import { HeaderSearch } from "./header-search";
import { MobileNav } from "./mobile-nav";
import { guideMenu, mainLinks, policyMenu, publicLinks, publicTrailingLinks } from "./nav-config";
import { NavLink } from "./nav-link";
import { NavMenu } from "./nav-menu";
import { CustomerOnly } from "./session-view";

import type { NavLink as NavLinkItem } from "./nav-config";

const mainHrefs = mainLinks.map((link) => link.href);
const publicHrefs = [...publicLinks, ...publicTrailingLinks].map((link) => link.href);

/** The column every public page lines up on (globals.css). */
const container =
  "mx-auto flex h-full w-full max-w-[var(--page-w)] items-center px-4 sm:px-6 lg:px-[var(--page-x)]";
const focusRing = "focus-visible:ring-accent focus-visible:ring-2 focus-visible:outline-none";
const actionLink = cn(
  "text-ink-secondary hover:bg-bg-subtle hover:text-ink-primary inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-[var(--r-md)] px-2.5 text-sm font-medium transition-colors",
  focusRing,
);
/**
 * The main row. Where the visitor is and where the pointer is never look alike: the current entry carries a bar on the
 * header's lower edge, a hovered one only darkens its word. The weight never changes, so nothing in the row moves.
 */
const menuStyle = {
  className: cn(
    "relative inline-flex h-11 items-center text-sm font-medium whitespace-nowrap transition-colors",
    "after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:content-['']",
    focusRing,
  ),
  currentClassName: "text-ink-primary after:bg-ink-primary",
  idleClassName: "text-ink-secondary hover:text-ink-primary",
};

function MainLinks({
  links,
  siblings,
}: {
  links: readonly NavLinkItem[];
  siblings: readonly string[];
}) {
  return links.map((link) => (
    <NavLink
      key={link.label}
      href={link.href}
      siblings={siblings}
      alsoCurrentOn={link.alsoCurrentOn ?? []}
      className={menuStyle.className}
      currentClassName={menuStyle.currentClassName}
      idleClassName={menuStyle.idleClassName}
    >
      {link.label}
    </NavLink>
  ));
}

// Heights are load-bearing: h-16 + h-13 (mobile) / h-16 + h-11 (md+) must equal --header-h.
// Borders sit inside those heights (border-box), so never add padding or borders to <header>.
// Its column is the same on every page, the account's too: nothing in it moves as the visitor goes from one to another.
export function SiteHeader({ account = false }: { account?: boolean }) {
  return (
    // Solid on purpose: with any see-through the page's own words and pictures ghost behind the logo as it scrolls.
    <header className="bg-bg-surface sticky top-0 z-40">
      <div className="border-border-default h-16 md:border-b">
        <div className={cn(container, "gap-2 md:gap-4")}>
          <MobileNav />
          <Link
            href="/"
            aria-label={`${BRAND.name} – Trang chủ`}
            className={cn(
              "font-display inline-flex shrink-0 items-center gap-2 rounded-sm text-base font-bold tracking-tight sm:text-lg",
              focusRing,
            )}
          >
            {/* The link's name already says the brand: the picture is decoration beside the wordmark. */}
            <Logo variant="mark" height={36} decorative />
            <span>
              {BRAND.wordmark.primary}
              <span className="text-accent">{BRAND.wordmark.accent}</span>
            </span>
          </Link>
          <div className="flex min-w-0 flex-1 items-center gap-4">
            {/* The search and the chat need a session: a visitor would land on the login page. */}
            <CustomerOnly>
              <HeaderSearch className="mx-auto hidden max-w-xl md:flex" />
            </CustomerOnly>
            <div className="ml-auto flex shrink-0 items-center gap-1">
              <CustomerOnly>
                <ChatHeaderLink className={cn(actionLink, "hidden sm:inline-flex")} />
              </CustomerOnly>
              <HeaderOpenAccountLink className={cn(actionLink, "hidden sm:inline-flex")} />
              <HeaderAccountLink className={cn(actionLink, "hidden sm:inline-flex")} />
              <NotificationBell />
              <ThemeToggle />
              {/* The way to a quote stays in reach while the page scrolls; the account pages have their own. */}
              {account ? null : (
                <QuoteLink className="bg-ink-primary text-bg-surface hover:bg-ink-primary/85 ml-3 hidden h-10 px-5 text-sm sm:inline-flex" />
              )}
            </div>
          </div>
        </div>
      </div>

      <div className="border-border-default h-13 border-b md:hidden">
        <div className={container}>
          <CustomerOnly>
            <HeaderSearch />
          </CustomerOnly>
        </div>
      </div>

      <div className="border-border-default hidden h-11 border-b md:block">
        <div className={cn(container, "gap-6")}>
          <nav aria-label="Điều hướng chính" className="flex flex-1 items-center gap-4 lg:gap-6">
            <MainLinks links={publicLinks} siblings={publicHrefs} />
            <NavMenu label={guideMenu.label} links={guideMenu.links} {...menuStyle} />
            <NavMenu label={policyMenu.label} links={policyMenu.links} {...menuStyle} />
            <MainLinks links={publicTrailingLinks} siblings={publicHrefs} />
            <CustomerOnly>
              <div className="ml-auto flex items-center gap-4 lg:gap-6">
                <MainLinks links={mainLinks} siblings={mainHrefs} />
              </div>
            </CustomerOnly>
          </nav>
        </div>
      </div>
    </header>
  );
}
