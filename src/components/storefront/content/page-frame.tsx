import { cn } from "@/lib/cn";

import { ContentLink, RichText } from "./rich-text";

import type { PageLink } from "@/content/types";
import type { ReactNode } from "react";

export const contentContainer = "mx-auto w-full max-w-7xl px-4 sm:px-6 lg:px-8";

/** "22/12/2026" from "2026-12-22": the day the text changed, written the Vietnamese way. */
export function formatUpdated(isoDate: string): string {
  const [year, month, day] = isoDate.split("-");
  return `${day}/${month}/${year}`;
}

/** The head of every content page: one h1, the answer in two or three sentences, and the day the text changed. */
export function PageHeading({
  title,
  summary,
  updated,
  children,
}: {
  title: string;
  summary: readonly string[];
  updated?: string;
  children?: ReactNode;
}) {
  return (
    <header className="border-border-default border-b">
      <div className={cn(contentContainer, "grid grid-cols-12 gap-6 pt-16 pb-12")}>
        <div className="col-span-12 lg:col-span-8 lg:col-start-4">
          <h1 className="font-public text-page-title text-ink-primary font-bold text-balance">
            {title}
          </h1>
          <div className="mt-6 max-w-[68ch] space-y-3">
            {summary.map((sentence) => (
              <p key={sentence} className="text-read text-ink-secondary">
                <RichText text={sentence} />
              </p>
            ))}
          </div>
          {updated ? (
            <p className="text-ink-tertiary text-note mt-6">
              Cập nhật ngày <time dateTime={updated}>{formatUpdated(updated)}</time>
            </p>
          ) : null}
          {children}
        </div>
      </div>
    </header>
  );
}

/** The links to the pages a reader goes to next. */
export function RelatedLinks({ links }: { links: readonly PageLink[] }) {
  if (links.length === 0) return null;
  return (
    <nav aria-label="Trang liên quan" className="sticky top-[var(--sticky-top)]">
      <p className="text-ink-tertiary text-note mb-3 font-medium">Trang liên quan</p>
      <ul className="text-note space-y-2">
        {links.map((link) => (
          <li key={link.href}>
            <ContentLink href={link.href}>{link.label}</ContentLink>
          </li>
        ))}
      </ul>
    </nav>
  );
}

/**
 * The 3 + 7 + 2 grid of the reading pages at 1440 (SO-DO-TRANG.md §2): the table of contents, the reading column held
 * to 60-70 characters a line, and the related pages.
 */
export function ReadingGrid({
  toc,
  related,
  children,
}: {
  toc: ReactNode;
  related: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={cn(contentContainer, "grid grid-cols-12 gap-6 py-16")}>
      <aside className="col-span-3 hidden lg:block">{toc}</aside>
      <article className="col-span-12 max-w-[68ch] lg:col-span-7">{children}</article>
      <aside className="col-span-2 hidden lg:block">{related}</aside>
    </div>
  );
}
