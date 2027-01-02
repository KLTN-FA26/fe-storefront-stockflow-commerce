import { cn } from "@/lib/cn";

import { cta } from "../cta";
import { contentContainer } from "./page-frame";

import type { ReactNode } from "react";

/** As tall as the window under the header; what stands on it needs 36rem. */
export const openingHeight = "min-h-[max(36rem,calc(100dvh-var(--header-h)))]";

/** The title of a page. */
export const openingTitle = "heading-page text-page-title";

/** The action of an opening. */
export const paperButton = cta({ size: "screen" });

/**
 * The screen a page opens on: as tall as the window under the header, and one thing on it.
 */
export function Opening({
  id,
  className,
  behind,
  children,
}: {
  id?: string;
  className?: string;
  /** Lies on the ground from edge to edge, under everything else. */
  behind?: ReactNode;
  children: ReactNode;
}) {
  return (
    <header
      id={id}
      data-stop=""
      className="bg-bg-surface text-ink-primary relative scroll-mt-[var(--header-h)] overflow-clip"
    >
      {behind}
      <div className={cn(contentContainer, openingHeight, "relative", className)}>{children}</div>
    </header>
  );
}
