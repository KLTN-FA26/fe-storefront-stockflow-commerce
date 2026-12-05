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
import { ThemeToggle } from "@/components/storefront/theme-toggle";

import { HeaderSearch } from "./header-search";
import { MobileNav } from "./mobile-nav";
import { mainLinks } from "./nav-config";
import { NavLink } from "./nav-link";

const mainHrefs = mainLinks.map((link) => link.href);

const container = "mx-auto flex h-full w-full max-w-7xl items-center px-4 sm:px-6 lg:px-8";
const focusRing = "focus-visible:ring-accent focus-visible:ring-2 focus-visible:outline-none";
const actionLink = cn(
  "text-ink-secondary hover:bg-bg-subtle hover:text-ink-primary inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-[var(--r-md)] px-2.5 text-sm font-medium transition-colors",
  focusRing,
);
const tier2Link = cn(
  "inline-flex h-11 items-center text-sm whitespace-nowrap transition-colors",
  focusRing,
);

// Heights are load-bearing: h-16 + h-13 (mobile) / h-16 + h-11 (md+) must equal --header-h.
// Borders sit inside those heights (border-box), so never add padding or borders to <header>.
export function SiteHeader({ account = false }: { account?: boolean }) {
  return (
    <header className="bg-bg-surface/95 sticky top-0 z-40 shadow-sm backdrop-blur">
      <div className="border-border-default h-16 md:border-b">
        <div
          className={cn(container, "gap-2 md:gap-4", account && "lg:max-w-none lg:gap-0 lg:px-0")}
        >
          <MobileNav />
          <Link
            href="/"
            aria-label={`${BRAND.name} – Trang chủ`}
            className={cn(
              "font-display inline-flex shrink-0 items-center gap-2 rounded-sm text-base font-bold tracking-tight sm:text-lg",
              focusRing,
              account &&
                "lg:flex lg:h-full lg:w-[var(--account-rail-width)] lg:items-center lg:px-[var(--account-rail-padding)]",
            )}
          >
            {/* The link's name already says the brand: the picture is decoration beside the wordmark. */}
            <Logo variant="mark" height={36} decorative />
            <span>
              {BRAND.wordmark.primary}
              <span className="text-accent">{BRAND.wordmark.accent}</span>
            </span>
          </Link>
          <div
            className={cn(
              "flex min-w-0 flex-1 items-center gap-4",
              account && "lg:px-[var(--account-page-padding)]",
            )}
          >
            <HeaderSearch className="mx-auto hidden max-w-xl md:flex" />
            <div className="ml-auto flex items-center gap-1">
              <ChatHeaderLink className={cn(actionLink, "hidden sm:inline-flex")} />
              <HeaderOpenAccountLink className={cn(actionLink, "hidden sm:inline-flex")} />
              <HeaderAccountLink className={cn(actionLink, "hidden sm:inline-flex")} />
              <NotificationBell />
              <ThemeToggle />
            </div>
          </div>
        </div>
      </div>

      <div className="border-border-default h-13 border-b md:hidden">
        <div className={container}>
          <HeaderSearch />
        </div>
      </div>

      <div className="border-border-default hidden h-11 border-b md:block">
        <div
          className={cn(
            container,
            "gap-6",
            account &&
              "lg:max-w-none lg:pr-[var(--account-page-padding)] lg:pl-[calc(var(--account-rail-width)+var(--account-page-padding))]",
          )}
        >
          <nav aria-label="Điều hướng chính" className="flex items-center gap-4 lg:gap-6">
            {mainLinks.map((link) => (
              <NavLink
                key={link.label}
                href={link.href}
                siblings={mainHrefs}
                alsoCurrentOn={link.alsoCurrentOn ?? []}
                className={cn(tier2Link, "hover:text-accent")}
                currentClassName="text-accent font-semibold"
                idleClassName="text-ink-primary font-medium"
              >
                {link.label}
              </NavLink>
            ))}
          </nav>
        </div>
      </div>
    </header>
  );
}
