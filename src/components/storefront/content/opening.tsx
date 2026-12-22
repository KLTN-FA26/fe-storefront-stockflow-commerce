import { cn } from "@/lib/cn";

import { contentContainer } from "./page-frame";

import type { ReactNode } from "react";

/** As tall as the window under the header; what stands on it needs 36rem. */
export const openingHeight = "min-h-[max(36rem,calc(100dvh-var(--header-h)))]";

/** The title of a page on its own ground. */
export const openingTitle =
  "heading-serif text-[4rem] leading-[4.625rem] big:text-[4.75rem] big:leading-[5.375rem]";

/** An action on a coloured ground: a piece of paper to press. */
export const paperButton = cn(
  "m-press bg-stock-paper text-stock-ink hover:bg-stock-white inline-flex h-12 items-center rounded-[var(--r-sm)] px-6",
  "text-base font-semibold",
  "focus-visible:ring-stock-paper focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none",
);

/**
 * The field a page opens on: a ground of its own from edge to edge, as tall as the window under the header, and one
 * thing on it. Links on it take the colour of its text, which `ground` sets as `--accent`.
 */
export function Opening({
  id,
  ground,
  className,
  behind,
  children,
}: {
  id?: string;
  ground: string;
  className?: string;
  /** Lies on the ground from edge to edge, under everything else. */
  behind?: ReactNode;
  children: ReactNode;
}) {
  return (
    <header
      id={id}
      data-stop=""
      className={cn("relative scroll-mt-[var(--header-h)] overflow-clip", ground)}
    >
      {behind}
      <div className={cn(contentContainer, openingHeight, "relative", className)}>{children}</div>
    </header>
  );
}
