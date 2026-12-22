import Image from "next/image";

import { cn } from "@/lib/cn";

import { ContentLink, RichText } from "./rich-text";
import { Unbroken } from "./unbroken";

import type { PageLink } from "@/content/types";
import type { ReactNode } from "react";

/** The column of every public page; its edges are the header's (`--page-w`, `--page-x`, set by the site layout). */
export const contentContainer =
  "mx-auto w-full max-w-[var(--page-w,85rem)] px-4 sm:px-6 lg:px-[var(--page-x,2.5rem)]";

export interface Picture {
  src: string;
  alt: string;
  /** What must stay in sight when the frame crops it (`object-position`). */
  position?: string;
}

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

/** The head of a public page: one h1 and the answer to the page's question, on the header's own left edge. */
export function PageHeading({
  title,
  summary,
  updated,
  picture,
  compact = false,
  children,
}: {
  title: string;
  summary: readonly string[];
  updated?: string;
  /** A photograph of what the page is about: it takes the right half, out to the window's edge. */
  picture?: Picture;
  /** Little air above and below, where the page's first picture belongs in the same window. */
  compact?: boolean;
  children?: ReactNode;
}) {
  const heading = (
    <h1 className="heading-serif text-page-title text-ink-primary">
      <Unbroken text={title} />
    </h1>
  );
  const answer = (
    <>
      <div className="max-w-[44rem] space-y-3">
        {summary.map((sentence) => (
          <p key={sentence} className="text-lead text-ink-secondary text-pretty">
            <RichText text={sentence} />
          </p>
        ))}
      </div>
      {children}
      {updated ? <UpdatedLine date={updated} className="mt-5" /> : null}
    </>
  );
  if (!picture) {
    return (
      <header>
        <div
          className={cn(
            contentContainer,
            "grid grid-cols-12 gap-x-6 gap-y-5",
            compact ? "items-center py-6" : "pt-14 pb-12",
          )}
        >
          <div className="col-span-12 lg:col-span-5 lg:pr-6">{heading}</div>
          {/* The first line of the answer sits level with the title's. */}
          <div className={cn("col-span-12 lg:col-span-7", !compact && "lg:pt-6")}>{answer}</div>
        </div>
      </header>
    );
  }
  return (
    <header className="relative">
      <div className={cn(contentContainer, "grid grid-cols-2")}>
        <div className="flex min-h-[21.5rem] flex-col justify-center py-10 pr-16">
          {heading}
          <div className="mt-5">{answer}</div>
        </div>
      </div>
      <div className="absolute inset-y-0 right-0 left-1/2">
        <Image
          src={picture.src}
          alt={picture.alt}
          fill
          priority
          sizes="50vw"
          className="object-cover"
          style={{ objectPosition: picture.position ?? "50% 50%" }}
        />
      </div>
    </header>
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

/** The reading page's body: the sections on nine columns, the table of contents on the last three. */
export function ReadingGrid({ toc, children }: { toc: ReactNode; children: ReactNode }) {
  return (
    <div className={cn(contentContainer, "grid grid-cols-12 gap-x-6 pt-12 pb-20")}>
      <article className="col-span-12 lg:col-span-9">{children}</article>
      <aside className="col-span-3 hidden pt-6 pl-10 lg:block">{toc}</aside>
    </div>
  );
}
