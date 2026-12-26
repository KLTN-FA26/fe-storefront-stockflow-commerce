"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { QUOTE_REQUEST_PROGRESS_TEXT as T } from "@/constants/quote-request-progress-text";
import { Notice } from "@/components/storefront/desk/notice";
import { describeApiError } from "@/lib/api/describe-error";
import { useHasPermission } from "@/lib/auth/my-permissions";
import { PERM } from "@/lib/auth/permission-codes";

import { useQuoteRequestProgress } from "../queries";
import { isValidQuoteRequestId } from "../schemas";
import { openQuoteOf, progressItems } from "../selectors";
import { ProgressList } from "./progress-list";

/**
 * Where the customer's quote request stands, in the BE's five steps: we look at it, the technical
 * review, the quote priced and written, sent, answered. Loads on its own so a failure never hides
 * the request; a request the BE does not answer for (404) shows nothing.
 */
export function QuoteRequestProgress({
  requestId,
  sentAt,
}: {
  requestId: string;
  /** When the request was sent: no step of it is told to be held since before. */
  sentAt?: string;
}) {
  // sales-quotes:READ, which the CUSTOMER role holds; an account without it is not asked.
  const allowed = useHasPermission(PERM.quotesRead);
  const { data, isPending, error, refetch, isFetching } = useQuoteRequestProgress(
    requestId,
    allowed,
  );

  // A disabled query stays pending: no skeleton for a read that will never run.
  if (!allowed || !isValidQuoteRequestId(requestId)) return null;

  if (isPending && !error) {
    return (
      <div role="status" aria-label={T.loading}>
        <div className="grid animate-pulse gap-3 motion-reduce:animate-none md:auto-cols-fr md:grid-flow-col md:gap-x-1.5">
          {[0, 1, 2, 3, 4].map((index) => (
            <span key={index} className="grid gap-3">
              <span className="bg-bg-muted hidden h-1.5 rounded-full md:block" />
              <span className="bg-bg-muted h-5.5 w-3/5 rounded-[var(--r-sm)]" />
            </span>
          ))}
        </div>
      </div>
    );
  }
  if (error) {
    return (
      <Notice title={T.loadFailed} onRetry={() => void refetch()} retrying={isFetching}>
        {describeApiError(error)}
      </Notice>
    );
  }
  if (!data || data.steps.length === 0) return null;
  const quote = openQuoteOf(data);

  return (
    <div aria-live="polite">
      <ProgressList
        steps={progressItems(data, sentAt)}
        label={T.ariaLabel}
        alertLabel={T.overdue}
      />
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
