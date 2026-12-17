"use client";

import { ArrowRight, RotateCw } from "lucide-react";
import Link from "next/link";
import { useEffect, useRef } from "react";

import { STORE_ROUTES } from "@/constants";
import {
  QUOTE_REQUEST_PROGRESS_TEXT as T,
  quoteProgressAnchor,
} from "@/constants/quote-request-progress-text";
import { Skeleton } from "@/components/shared";
import { ProgressSteps } from "@/components/storefront/progress-steps";
import { Button } from "@/components/ui/button";
import { describeApiError } from "@/lib/api/describe-error";
import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";

import { useQuoteRequestProgress } from "../queries";
import { isValidQuoteRequestId } from "../schemas";
import { openQuoteOf, progressItems } from "../selectors";

/**
 * Where the customer's quote request stands, in the BE's five steps: Sale looks, the technical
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
      <div role="status" aria-label={T.loading} className="grid gap-2">
        <Skeleton className="h-6 w-full rounded-[var(--r-md)]" />
        <Skeleton className="h-4 w-2/3 rounded-[var(--r-md)]" />
      </div>
    );
  }
  if (error) {
    return (
      <div className="text-ink-secondary flex flex-wrap items-center gap-2 text-sm">
        <span>{T.loadFailed}</span>
        <span className="text-ink-tertiary">{describeApiError(error)}</span>
        <Button
          type="button"
          variant="ghost"
          className="min-h-11 rounded-[var(--r-md)] px-3"
          disabled={isFetching}
          onClick={() => void refetch()}
        >
          <RotateCw aria-hidden className="size-4" />
          {isFetching ? T.retrying : T.retry}
        </Button>
      </div>
    );
  }
  if (!data || data.steps.length === 0) return null;
  const quote = openQuoteOf(data);

  return (
    <div id={anchor} className="grid scroll-mt-24 gap-3">
      <ProgressSteps steps={progressItems(data)} ariaLabel={T.ariaLabel} alertLabel={T.overdue} />
      {quote ? (
        <p className="text-ink-secondary flex flex-wrap items-center gap-x-2 text-sm">
          {quote.number ? <span className="text-ink-primary font-mono">{quote.number}</span> : null}
          <Link
            href={STORE_ROUTES.account.quotes.detail(quote.id)}
            className="text-accent focus-visible:ring-accent inline-flex min-h-11 items-center gap-1 rounded-sm font-semibold hover:underline focus-visible:ring-2 focus-visible:outline-none"
          >
            {T.viewQuote}
            <ArrowRight aria-hidden className="size-4" />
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
