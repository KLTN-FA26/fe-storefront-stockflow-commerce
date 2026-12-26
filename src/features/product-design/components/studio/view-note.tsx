import type { ReactNode } from "react";

import { cn } from "@/lib/cn";

const LINE =
  "bg-bg-surface border-border-default w-fit max-w-full rounded-[var(--r-md)] border px-2 py-1 text-center text-xs";

/** The lines a view says something in, one under the other at its bottom edge, over no control of it. */
export function ViewNotes({ children }: { children: ReactNode }) {
  return (
    <div className="pointer-events-none absolute inset-x-2 bottom-2 flex flex-col items-center gap-1">
      {children}
    </div>
  );
}

/**
 * A live region that is always in the view, so a screen reader hears the text put into it; the visible line is drawn
 * only while there is text. A `problem` is heard at once.
 */
export function ViewNote({ text, problem = false }: { text: string | null; problem?: boolean }) {
  const line = (shown: boolean) =>
    shown ? cn(LINE, problem ? "text-danger" : "text-ink-secondary") : "sr-only";
  return (
    <>
      <p role="status" className={line(text !== null && !problem)}>
        {problem ? null : text}
      </p>
      {problem && text ? (
        <p role="alert" className={line(true)}>
          {text}
        </p>
      ) : null}
    </>
  );
}
