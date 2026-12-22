import Link from "next/link";

import { BRAND } from "@/constants";
import { cn } from "@/lib/cn";

import { FooterLegalBlock } from "@/features/site-info";

import { footerAccountColumn, footerColumns, paymentMethods } from "./nav-config";
import { CustomerOnly, VisitorOnly } from "./session-view";

import type { NavLink } from "./nav-config";

/** The home page sets its pictures in a wider column (`--page-w`, `--page-x`); there the shell lines up with it. */
const container =
  "mx-auto w-full max-w-[var(--page-w,80rem)] px-4 sm:px-6 lg:px-[var(--page-x,2rem)]";
const focusRing =
  "focus-visible:ring-accent rounded-sm focus-visible:ring-2 focus-visible:outline-none";

function FooterColumn({ title, links }: { title: string; links: readonly NavLink[] }) {
  return (
    <div>
      <h2 className="text-ink-primary mb-2 text-sm font-semibold">{title}</h2>
      <ul className="text-ink-secondary text-sm">
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className={cn(
                "hover:text-ink-primary inline-flex min-h-9 items-center underline-offset-4 transition-colors hover:underline",
                focusRing,
              )}
            >
              {link.label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}

export function SiteFooter() {
  const year = new Date().getFullYear();

  return (
    <footer className="border-border-default bg-bg-surface border-t">
      <div
        className={cn(
          container,
          "grid grid-cols-2 gap-x-6 gap-y-8 pt-12 pb-10 lg:grid-cols-[1.4fr_repeat(4,1fr)]",
        )}
      >
        <div className="col-span-2 lg:col-span-1">
          <Link
            href="/"
            aria-label={`${BRAND.name} – Trang chủ`}
            className={cn("font-display inline-block text-xl font-bold tracking-tight", focusRing)}
          >
            <span>{BRAND.wordmark.primary}</span>
            <span className="text-accent">{BRAND.wordmark.accent}</span>
          </Link>
          <p className="text-ink-secondary mt-3 max-w-[16rem] text-sm leading-6">
            Ly và túi kraft in theo thiết kế của doanh nghiệp bạn. Thiết kế, nhận báo giá, ký hợp
            đồng và theo dõi đơn hàng trong một tài khoản.
          </p>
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

      <div className="border-border-default border-t">
        <div
          className={cn(
            container,
            "flex flex-col gap-6 py-6 sm:flex-row sm:items-start sm:justify-between sm:gap-16",
          )}
        >
          <FooterLegalBlock />
          <div className="text-ink-tertiary shrink-0 space-y-1 text-xs leading-5 sm:text-right">
            <ul aria-label="Phương thức thanh toán" className="flex gap-1.5 sm:justify-end">
              {paymentMethods.map((method, index) => (
                <li key={method}>
                  <span>{method}</span>
                  {index < paymentMethods.length - 1 ? "," : ""}
                </li>
              ))}
            </ul>
            <p>
              © {year} {BRAND.name}
            </p>
          </div>
        </div>
      </div>
    </footer>
  );
}
