"use client";

import Link from "next/link";
import { useEffect, useRef } from "react";

import { STORE_ROUTES } from "@/constants";
import {
  QUOTE_REQUEST_PROGRESS_TEXT as T,
  quoteProgressAnchor,
} from "@/constants/quote-request-progress-text";
import { Notice } from "@/components/storefront/desk/notice";
import { describeApiError } from "@/lib/api/describe-error";
import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";

import { useQuoteRequestProgress } from "../queries";
import { isValidQuoteRequestId } from "../schemas";
import { openQuoteOf, progressItems } from "../selectors";
import { ProgressList } from "./progress-list";

/** Under a line of its own, on the paper of the request it belongs to. */
const PART = "border-border-default mt-4 border-t pt-4";

/**
 * Where the customer's quote request stands, in the BE's five steps: we look at it, the technical
 * review, the quote priced and written, sent, answered. Loads on its own so a failure never hides
 * the request; a request the BE does not answer for (404) shows nothing.
 */
export function QuoteRequestProgress({ requestId }: { requestId: string }) {
  // sales-quotes:READ, which the CUSTOMER role holds; an account without it is not asked.
  const allowed = useHasPermission(PERM.quotesRead);
  const { data, isPending, error, refetch, isFetching } = useQuoteRequestProgress(
    requestId,
    allowed,
  );
  const anchor = quoteProgressAnchor(requestId);
  const shown = Boolean(data && data.steps.length > 0);
  useScrollToAnchorOnce(anchor, shown);

  // A disabled query stays pending: no skeleton for a read that will never run.
  if (!allowed || !isValidQuoteRequestId(requestId)) return null;

  if (isPending && !error) {
    return (
      <div role="status" aria-label={T.loading} className={PART}>
        <div className="grid animate-pulse gap-3 motion-reduce:animate-none">
          {[0, 1, 2, 3, 4].map((index) => (
            <span key={index} className="bg-bg-muted h-5 w-3/5 rounded-[var(--r-sm)]" />
          ))}
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <div className={PART}>
        <Notice title={T.loadFailed} onRetry={() => void refetch()} retrying={isFetching}>
          {describeApiError(error)}
        </Notice>
      </div>
    );
  }
  if (!data || data.steps.length === 0) return null;
  const quote = openQuoteOf(data);

  return (
    <div
      id={anchor}
      aria-live="polite"
      className={`${PART} scroll-mt-[calc(var(--header-h)+1.5rem)]`}
    >
      <ProgressList steps={progressItems(data)} label={T.ariaLabel} alertLabel={T.overdue} />
      {quote ? (
        <p className="text-note mt-2">
          <Link
            href={STORE_ROUTES.account.quotes.detail(quote.id)}
            className="text-ink-primary inline-flex min-h-11 items-center rounded-[var(--r-sm)] font-semibold tabular-nums underline underline-offset-4"
          >
            {T.viewQuote}
            {quote.number ? ` ${quote.number}` : ""}
          </Link>
        </p>
      ) : null}
    </div>
  );
}

/**
 * A link to `#anchor` (the chat card's "Xem tiến độ") lands before the progress has loaded, so the
 * browser finds no element and stays at the top. Once the progress is on screen, scroll to it -
 * once per mount, and only when the page was opened for this anchor.
 */
function useScrollToAnchorOnce(anchor: string, ready: boolean) {
  const done = useRef(false);
  useEffect(() => {
    if (!ready || done.current) return;
    if (window.location.hash !== `#${anchor}`) return;
    done.current = true;
    document.getElementById(anchor)?.scrollIntoView({ block: "start" });
  }, [anchor, ready]);
}
