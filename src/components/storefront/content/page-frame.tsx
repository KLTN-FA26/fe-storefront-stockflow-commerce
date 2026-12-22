import { ArrowRight } from "lucide-react";
import Link from "next/link";

import { cn } from "@/lib/cn";

import { ContentLink } from "./rich-text";

import type { PageLink } from "@/content/types";
import type { ReactNode } from "react";

/** The column of every public page; its edges are the header's (`--page-w`, `--page-x`, set by the site layout). */
export const contentContainer = cn(
  "mx-auto w-full max-w-[var(--page-w,85rem)] px-4 sm:px-6 lg:px-[var(--page-x,2.5rem)]",
  // What is drawn on the column is measured in this: an 80th of what lies between its edges, 1rem in the narrowest.
  "[--u:calc((var(--page-w,85rem)-2*var(--page-x,2.5rem))/80)]",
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

/** The pages a reader goes to next, on one line at the end of the page. */
export function RelatedLinks({ links }: { links: readonly PageLink[] }) {
  if (links.length === 0) return null;
  return (
    <nav aria-label="Trang liên quan" className={cn(contentContainer, "pb-20")}>
      <div className="border-border-default flex flex-wrap items-baseline gap-x-10 gap-y-2 border-t pt-6">
        <p className="text-ink-tertiary text-note">Trang liên quan</p>
        <ul className="text-read flex flex-wrap gap-x-10 gap-y-2">
          {links.map((link) => (
            <li key={link.href}>
              <ContentLink href={link.href}>{link.label}</ContentLink>
            </li>
          ))}
        </ul>
      </div>
    </nav>
  );
}

/** The end of a page scrolled by screens: where to go next, and with the footer under it exactly one more screen. */
export function ClosingLinks({ links }: { links: readonly PageLink[] }) {
  return (
    <nav
      data-stop=""
      aria-label="Trang liên quan"
      className="page-closing bg-bg-subtle flex flex-col justify-center"
    >
      <ul className={cn(contentContainer, "flex flex-wrap gap-x-14 gap-y-3")}>
        {links.map((link) => (
          <li key={link.href}>
            <Link
              href={link.href}
              className="heading-serif text-ink-primary focus-visible:ring-ring inline-flex items-baseline gap-3 rounded-[var(--r-xs)] text-[clamp(1.75rem,4svh,2.5rem)] leading-tight focus-visible:ring-2 focus-visible:outline-none"
            >
              <span className="m-underline">{link.label}</span>
              <ArrowRight aria-hidden="true" className="size-5 self-center" />
            </Link>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * What follows the opening of a page to be read: one free stretch for the scroll, however long it is, and at least a
 * window of it.
 */
export function ReadingStretch({ children }: { children: ReactNode }) {
  return (
    <div data-stop="" className="page-screen">
      {children}
    </div>
  );
}

/** The reading page's body: the sections on nine columns, the table of contents on the last three. */
export function ReadingGrid({ toc, children }: { toc: ReactNode; children: ReactNode }) {
  return (
    <div className={cn(contentContainer, "grid grid-cols-12 gap-x-6 pt-12 pb-20")}>
      <article className="col-span-12 lg:col-span-9">{children}</article>
      <aside className="col-span-3 hidden pt-6 pl-10 lg:block">{toc}</aside>
    </div>
  );
}
