import { cn } from "@/lib/cn";

import { cta } from "../cta";

import type { ReactNode } from "react";

/**
 * A part of a page that has something to say of itself: it could not be read, may not be read, was changed meanwhile.
 * It bears a clerk's mark as the steps of an order do, and the page's own type: no box.
 */
export function Notice({
  title,
  children,
  urgent = false,
  onRetry,
  retryLabel = "Thử lại",
  retrying = false,
  className,
}: {
  /** Left out where one sentence says it all. */
  title?: ReactNode;
  children?: ReactNode;
  /** It failed: said at once to those who listen to the page. */
  urgent?: boolean;
  onRetry?: (() => void) | undefined;
  retryLabel?: string;
  retrying?: boolean;
  className?: string;
}) {
  return (
    <div
      role={urgent ? "alert" : "status"}
      className={cn("flex max-w-[46em] items-start gap-3", className)}
    >
      <svg
        viewBox="0 0 24 24"
        aria-hidden="true"
        className={cn("mt-0.5 size-6 shrink-0", urgent ? "text-danger-ink" : "text-accent")}
        fill="none"
        stroke="currentColor"
        strokeWidth="1.75"
        strokeLinecap="round"
      >
        <circle cx="12" cy="12" r="10" />
        <path d="M12 7v6.25" strokeWidth="2.25" />
        <circle cx="12" cy="16.75" r="1.35" fill="currentColor" stroke="none" />
      </svg>
      <div className="min-w-0">
        {title ? <p className="text-support font-semibold">{title}</p> : null}
        {children ? (
          <div
            className={cn(
              "text-pretty",
              title ? "text-note text-ink-secondary mt-0.5" : "text-support",
            )}
          >
            {children}
          </div>
        ) : null}
        {onRetry ? (
          <button
            type="button"
            className={cn(
              cta({ look: "outline" }),
              "mt-3 cursor-pointer disabled:cursor-default disabled:opacity-60",
            )}
            disabled={retrying}
            aria-busy={retrying}
            onClick={onRetry}
          >
            {retrying ? "Đang tải lại…" : retryLabel}
          </button>
        ) : null}
      </div>
    </div>
  );
}
