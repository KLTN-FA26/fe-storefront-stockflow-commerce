import { BRAND } from "@/constants";
import { onTone } from "@/constants/tones";
import { cn } from "@/lib/cn";

import { FooterLegalBlock } from "@/features/site-info/components/seller-blocks";
import { Logo } from "@/components/shared/Logo";

import { IntentLink } from "../intent-link";
import { FooterLink } from "./footer-link";
import { headerColumn } from "./header-style";
import { footerAccountColumn, footerColumns, PAYMENT_LINE } from "./nav-config";
import { CustomerOnly, VisitorOnly } from "./session-view";

import type { NavLink } from "./nav-config";

function FooterColumn({ title, links }: { title: string; links: readonly NavLink[] }) {
  return (
    <div>
      <h2 className="mb-1.5 font-semibold">{title}</h2>
      <ul>
        {links.map((link) => (
          <li key={link.href}>
            <FooterLink {...link} />
          </li>
        ))}
      </ul>
    </div>
  );
}

/**
 * The foot of every page, as the last leaf of a book says who printed it: the company and its telephone, then every page
 * once. One dark sheet in both themes, so the last colour of the page above it is what one sees.
 */
export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer
      {...onTone("night")}
      className="bg-bg-surface text-ink-primary text-note flex flex-col xl:min-h-[var(--footer-h)]"
    >
      <div
        className={cn(
          headerColumn,
          "grid grow grid-cols-2 content-start gap-x-6 gap-y-8 pt-10 pb-6 lg:grid-cols-[minmax(0,1.9fr)_repeat(4,minmax(0,1fr))] lg:gap-x-10",
        )}
      >
        <div className="col-span-2 lg:col-span-1">
          <IntentLink
            href="/"
            aria-label={`${BRAND.shortName} – Trang chủ`}
            className="-mt-2 mb-1 inline-block rounded-[var(--r-sm)]"
          >
            <Logo height={72} decorative />
          </IntentLink>
          <FooterLegalBlock />
        </div>
        {footerColumns.map((column) => (
          <FooterColumn key={column.title} title={column.title} links={column.links} />
        ))}
        {/* The account column follows the session, so a visitor is offered only what opens for them. */}
        <VisitorOnly>
          <FooterColumn title={footerAccountColumn.title} links={footerAccountColumn.visitor} />
        </VisitorOnly>
        <CustomerOnly>
          <FooterColumn title={footerAccountColumn.title} links={footerAccountColumn.customer} />
        </CustomerOnly>
      </div>

      <div
        className={cn(
          headerColumn,
          "text-ink-secondary flex flex-wrap justify-between gap-x-10 gap-y-2 pb-6",
        )}
      >
        <p>
          © {year} {BRAND.name}
        </p>
        <p>{PAYMENT_LINE}</p>
      </div>
    </footer>
  );
}
