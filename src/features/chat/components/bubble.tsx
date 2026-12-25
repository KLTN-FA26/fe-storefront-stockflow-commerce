import { onTone } from "@/constants/tones";

import { cn } from "@/lib/cn";

import type { ReactNode } from "react";

/**
 * One message at its side of the talk: the customer's on the right, ours on the left. What can be done with it shows
 * beside it while it is pointed at or has the keyboard; where nothing can be pointed at it is always there.
 */
export function SpeechLine({
  mine,
  actions,
  children,
}: {
  mine: boolean;
  actions?: ReactNode;
  children: ReactNode;
}) {
  return (
    <div className={cn("group/line flex items-center gap-1", mine && "flex-row-reverse")}>
      <div
        className={cn(
          "flex max-w-[min(88%,34em)] min-w-0 flex-col gap-1.5",
          mine ? "items-end" : "items-start",
        )}
      >
        {children}
      </div>
      {actions ? (
        <div className="flex shrink-0 opacity-0 transition-opacity group-hover/line:opacity-100 focus-within:opacity-100 motion-reduce:transition-none [@media(hover:none)]:opacity-100">
          {actions}
        </div>
      ) : null}
    </div>
  );
}

/**
 * What somebody said: the customer's words in the ink of the page's ground, ours on a quiet tint. The last of what one
 * person said in one go has its corner on their side squared.
 */
export function Bubble({
  mine,
  last = true,
  faded = false,
  children,
}: {
  mine: boolean;
  last?: boolean;
  /** Taken back, or still on its way. */
  faded?: boolean;
  children: ReactNode;
}) {
  return (
    <div
      {...(mine ? onTone("moss") : {})}
      className={cn(
        "text-support text-ink-primary max-w-full min-w-0 rounded-[var(--r-md)] px-4 py-2.5 text-pretty [overflow-wrap:anywhere] whitespace-pre-wrap",
        mine ? "bg-bg-surface" : "bg-bg-muted",
        last && (mine ? "rounded-br-none" : "rounded-bl-none"),
        faded && "opacity-65",
      )}
    >
      {children}
    </div>
  );
}

export function LineAction({
  label,
  onClick,
  children,
}: {
  label: string;
  onClick: () => void;
  children: ReactNode;
}) {
  return (
    <button
      type="button"
      onClick={onClick}
      aria-label={label}
      title={label}
      className="text-ink-secondary hover:text-ink-primary flex size-11 items-center justify-center transition-colors"
    >
      {children}
    </button>
  );
}
