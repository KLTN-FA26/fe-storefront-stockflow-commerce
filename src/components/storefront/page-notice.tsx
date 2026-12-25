import { RefreshCw } from "lucide-react";

import { cn } from "@/lib/cn";

import { cta } from "./cta";

import type { ReactNode } from "react";

/**
 * What stands in a page's place while there is nothing to show there: nothing yet, nothing found, or it could not be
 * read. Said plainly at the head of the column, with the way on; no box and no icon.
 */
export function PageNotice({
  title,
  children,
  action,
  onRetry,
  retrying = false,
  alert = onRetry !== undefined,
}: {
  title: string;
  children?: ReactNode;
  /** The way on, a `cta()` each. */
  action?: ReactNode;
  /** It could not be read, and may be asked for again. */
  onRetry?: (() => void) | undefined;
  retrying?: boolean;
  /** Something went wrong: read out as soon as it is there. */
  alert?: boolean;
}) {
  return (
    <div role={alert ? "alert" : undefined} className="py-4">
      <h2 className="text-section font-semibold text-balance">{title}</h2>
      {children ? (
        <p className="text-read text-ink-secondary mt-1 max-w-[36em] text-pretty">{children}</p>
      ) : null}
      {onRetry || action ? (
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {onRetry ? (
            <button
              type="button"
              className={cn(cta(), "cursor-pointer disabled:cursor-default disabled:opacity-60")}
              onClick={onRetry}
              disabled={retrying}
              aria-busy={retrying}
            >
              <RefreshCw
                aria-hidden="true"
                className={cn("size-4", retrying && "animate-spin motion-reduce:animate-none")}
              />
              {retrying ? "Đang thử lại…" : "Thử lại"}
            </button>
          ) : null}
          {action}
        </div>
      ) : null}
    </div>
  );
}
