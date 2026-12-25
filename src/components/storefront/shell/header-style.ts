import { cn } from "@/lib/cn";

/** The column every public page lines up on (globals.css). */
export const headerColumn =
  "mx-auto w-full max-w-[var(--page-w)] px-4 sm:px-6 lg:px-[var(--page-x)]";

export const headerAction =
  "text-ink-secondary hover:text-ink-primary inline-flex h-11 min-w-11 items-center justify-center gap-2 rounded-[var(--r-sm)] px-2.5 text-note font-medium whitespace-nowrap transition-colors";

/** The same bar as under an entry of the row, on the row's lower edge, for an action whose page is open. */
export const headerActionHere = cn(
  "relative after:absolute after:inset-x-2.5 after:-bottom-2.5 after:h-0.5 after:content-['']",
  "aria-[current=page]:text-ink-primary aria-[current=page]:after:bg-ink-primary",
);

/**
 * An entry of a row. Where the visitor is and where the pointer is never look alike: the current entry carries a bar on
 * the row's lower edge, a hovered one only darkens its word. The weight never changes, so nothing in the row moves.
 */
export const headerEntry = {
  className: cn(
    "relative inline-flex h-full items-center text-note font-medium whitespace-nowrap transition-colors",
    "after:absolute after:inset-x-0 after:bottom-0 after:h-0.5 after:content-['']",
  ),
  currentClassName: "text-ink-primary after:bg-ink-primary",
  idleClassName: "text-ink-secondary hover:text-ink-primary",
};
