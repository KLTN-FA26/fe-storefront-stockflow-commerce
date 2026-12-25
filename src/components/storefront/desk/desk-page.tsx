import { ChevronLeft } from "lucide-react";
import Link from "next/link";

import { onTone } from "@/constants/tones";
import { cn } from "@/lib/cn";

import { contentContainer } from "../content/page-frame";

import type { DeskTone } from "@/constants/desk-pages";
import type { ReactNode } from "react";

/** The column of every page of the desk, the header's own. */
export const deskColumn = contentContainer;

/**
 * The cover of a page, in its place's colour and up to the top of the window: what one is looking at, in large words.
 * `foot` stands on its lower edge: the lists or the pages that belong together (`deskTab`).
 */
export function DeskCover({
  tone,
  children,
  aside,
  foot,
  className,
}: {
  tone: DeskTone;
  children: ReactNode;
  /** What stands beside the words, at the end of the column: an order's goods. */
  aside?: ReactNode;
  foot?: ReactNode;
  className?: string | undefined;
}) {
  return (
    <header
      data-head={tone}
      {...onTone(tone)}
      className="bg-bg-surface text-ink-primary relative overflow-hidden"
    >
      <div className={cn(deskColumn, "relative pt-7", foot ? "pb-0" : "pb-10", className)}>
        {aside}
        {children}
        {foot ? <div className="mt-8">{foot}</div> : null}
      </div>
    </header>
  );
}

/** The name of a page of the desk: large, yet a page one comes to every day leaves the window to what it holds. */
export function DeskTitle({ children, className }: { children: ReactNode; className?: string }) {
  return <h1 className={cn("heading-page text-chapter", className)}>{children}</h1>;
}

/** The way back to the list a page was opened from. */
export function DeskBack({ href, children }: { href: string; children: ReactNode }) {
  return (
    <Link
      href={href}
      className="text-ink-secondary hover:text-ink-primary text-note -ml-1.5 inline-flex min-h-11 items-center gap-1 rounded-[var(--r-sm)] pr-2 font-medium transition-colors"
    >
      <ChevronLeft aria-hidden="true" className="size-4" />
      {children}
    </Link>
  );
}

/** One of the lists, or pages, on the foot of a cover; the bar under it says which is open, as in the header. */
export const deskTab = cn(
  "relative inline-flex min-h-12 shrink-0 cursor-pointer items-center gap-2 text-support font-medium whitespace-nowrap transition-colors",
  "text-ink-secondary hover:text-ink-primary after:absolute after:inset-x-0 after:bottom-0 after:h-[0.1875rem]",
  "aria-[current]:text-ink-primary aria-[current]:after:bg-ink-primary",
  "aria-pressed:text-ink-primary aria-pressed:after:bg-ink-primary focus-visible:-outline-offset-4",
);

/** A part of a page under a heading, with nothing around it but room. */
export function DeskSection({
  id,
  title,
  aside,
  children,
  className,
}: {
  id: string;
  title: ReactNode;
  aside?: ReactNode;
  children: ReactNode;
  className?: string | undefined;
}) {
  return (
    <section
      aria-labelledby={id}
      className={cn("scroll-mt-[calc(var(--header-h)+1.5rem)]", className)}
    >
      <div className="mb-4 flex flex-wrap items-baseline justify-between gap-x-6 gap-y-1">
        <h2 id={id} className="text-sub font-semibold">
          {title}
        </h2>
        {aside}
      </div>
      {children}
    </section>
  );
}
