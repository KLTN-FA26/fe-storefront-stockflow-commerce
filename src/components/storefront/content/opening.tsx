import { cn } from "@/lib/cn";

import { contentContainer } from "./page-frame";

import type { ReactNode } from "react";

/** The title of a page on its own ground. */
export const openingTitle = "heading-serif text-[4rem] leading-[4.625rem]";

/** An action on a coloured ground: a piece of paper to press. */
export const paperButton = cn(
  "bg-stock-paper text-stock-ink hover:bg-stock-white inline-flex h-12 items-center rounded-[var(--r-sm)] px-6",
  "text-base font-semibold transition-colors",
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
  children,
}: {
  id?: string;
  ground: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <header id={id} className={cn("relative scroll-mt-[var(--header-h)] overflow-clip", ground)}>
      <div
        className={cn(
          contentContainer,
          "relative min-h-[clamp(36rem,calc(100svh-var(--header-h)),46rem)]",
          className,
        )}
      >
        {children}
      </div>
    </header>
  );
}
