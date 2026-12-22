import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/cn";

import type { PageLink } from "@/content/types";
import type { ReactNode } from "react";

/** The column of every public page; its edges are the header's (`--page-w`, `--page-x`, set in `globals.css`). */
export const contentContainer = cn(
  "mx-auto w-full max-w-[var(--page-w)] px-4 sm:px-6 lg:px-[var(--page-x)]",
  // What is drawn on the column is measured in this: an 80th of what lies between its edges, 1rem in the narrowest.
  "[--u:calc((var(--page-w)-2*var(--page-x))/80)]",
);

/** "22/12/2026" from "2026-12-22": the day the text changed, written the Vietnamese way. */
export function formatUpdated(isoDate: string): string {
  const [year, month, day] = isoDate.split("-");
  return `${day}/${month}/${year}`;
}

export function UpdatedLine({ date, className }: { date: string; className?: string }) {
  return (
    <p className={cn("text-ink-tertiary text-note", className)}>
      Cập nhật ngày <time dateTime={date}>{formatUpdated(date)}</time>
    </p>
  );
}

/**
 * The end of a page: where to go next. On a page turned by the screen it is, with the footer under it, exactly one more
 * screen; after a page to be read it is as high as its links.
 */
export function ClosingLinks({
  links,
  updated,
}: {
  links: readonly PageLink[];
  /** The day the page's text changed, for a page that says it. */
  updated?: string;
}) {
  return (
    <nav
      data-stop=""
      aria-label="Trang liên quan"
      className="page-closing bg-bg-subtle flex flex-col justify-center [[data-reading]+&]:min-h-0 [[data-reading]+&]:py-12"
    >
      <ul className={cn(contentContainer, "flex flex-wrap gap-x-14 gap-y-3")}>
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="heading-page text-ink-primary focus-visible:ring-ring text-section inline-flex items-baseline gap-3 rounded-[var(--r-xs)] focus-visible:ring-2 focus-visible:outline-none"
            >
              <span className="m-underline">{link.label}</span>
              <ArrowRight aria-hidden="true" className="size-5 self-center" />
            </Link>
          </li>
        ))}
      </ul>
      {updated ? <UpdatedLine date={updated} className={cn(contentContainer, "mt-6")} /> : null}
    </nav>
  );
}

/**
 * What follows the opening of a page to be read: one free stretch for the scroll, however long it is, and at least a
 * window of it. `turned`: the page is turned by the screen, and its last links keep their height.
 */
export function ReadingStretch({ turned, children }: { turned?: boolean; children: ReactNode }) {
  return (
    <div data-stop="" data-reading={turned ? undefined : ""} className="page-screen">
      {children}
    </div>
  );
}

/**
 * The reading page's body: the sections on nine columns, the table of contents on the last three. A section's ground
 * may run past the column to both edges of the window; the contents lie over it.
 */
export function ReadingGrid({ toc, children }: { toc: ReactNode; children: ReactNode }) {
  return (
    <div className="overflow-x-clip">
      <div
        className={cn(
          contentContainer,
          "grid grid-cols-12 gap-x-6 pt-10 pb-16 has-[>article>[data-band]:first-child]:pt-0",
        )}
      >
        <article className="col-span-12 lg:col-span-9">{children}</article>
        <aside className="relative z-10 col-span-3 hidden pt-9 pl-10 lg:block">{toc}</aside>
      </div>
    </div>
  );
}
