import { BRAND } from "@/constants";
import { onTone } from "@/constants/tones";
import { cn } from "@/lib/cn";

import { HeaderOpenAccountLink } from "@/features/auth/components/header-account-link";
import { IntentLink } from "@/components/storefront/intent-link";

import { AccountEntry, CustomerHeaderActions, CustomerHeaderRow } from "./customer-parts";
import firstPaint from "./first-paint.module.css";
import { HeaderLinks } from "./header-links";
import { headerAction, headerActionHere, headerColumn, headerEntry } from "./header-style";
import { MobileNav } from "./mobile-nav";
import { guideMenu, policyMenu, publicLinks, publicTrailingLinks } from "./nav-config";
import { NavMenu } from "./nav-menu";
import { VisitorQuote } from "./visitor-quote";

const publicHrefs = [...publicLinks, ...publicTrailingLinks].map((link) => link.href);

/**
 * White on every page, as the pages are (owner, 02/01/2027). One row for a visitor; a customer has a second one with their own work. The heights are `--header-h` in globals.css:
 * borders sit inside them, so nothing here may add to them. The column is the same on every page, the account's too.
 */
export function SiteHeader() {
  return (
    <header
      {...onTone("white")}
      className="site-header bg-bg-surface text-ink-primary sticky top-0 z-40 h-(--header-h)"
    >
      <i aria-hidden="true" className={firstPaint.slant} />
      <div className={cn(headerColumn, "flex h-16 items-center gap-3 lg:gap-9")}>
        <MobileNav />
        <IntentLink
          href="/"
          aria-label={`${BRAND.shortName} – Trang chủ`}
          className="text-ink-primary text-sub -mx-2 inline-flex h-11 shrink-0 items-center rounded-[var(--r-sm)] px-2 font-semibold tracking-tight"
        >
          {BRAND.shortName}
        </IntentLink>
        <nav
          aria-label="Điều hướng chính"
          className="hidden h-full items-center gap-5 lg:flex xl:gap-7"
        >
          <HeaderLinks links={publicLinks} siblings={publicHrefs} />
          <NavMenu
            label={guideMenu.label}
            links={guideMenu.links}
            container={headerColumn}
            {...headerEntry}
          />
          <NavMenu
            label={policyMenu.label}
            links={policyMenu.links}
            container={headerColumn}
            {...headerEntry}
          />
          <HeaderLinks links={publicTrailingLinks} siblings={publicHrefs} />
        </nav>
        <div className="ml-auto flex shrink-0 items-center gap-1">
          <CustomerHeaderActions />
          <HeaderOpenAccountLink
            className={cn(headerAction, headerActionHere, "hidden min-[84rem]:inline-flex")}
          />
          <AccountEntry className={cn(headerAction, "hidden sm:inline-flex")} />
          <VisitorQuote className="bg-ink-primary text-bg-surface text-note ml-2 hidden h-10 px-5 sm:inline-flex lg:hidden min-[72rem]:inline-flex" />
        </div>
      </div>
      <CustomerHeaderRow />
    </header>
  );
}
