"use client";

import { FLOW_TEXT } from "@/constants/quote-quotes-screen-text";

import { PageHeader } from "@/components/shared";
import { ListPagination } from "@/components/storefront/list-pagination";
import { Button } from "@/components/ui/button";

import { QuoteRowCard } from "./quote-row-card";
import {
  NoQuotesForFilter,
  NoQuotesYet,
  QuoteListSkeleton,
  QuoteLoadError,
  QuoteStaleNotice,
} from "./quote-states";
import { QuotesFilters } from "./quotes-filters";
import { useQuotesScreenState } from "./use-quotes-screen-state";

/** "Cần phản hồi" is the quotes waiting on the customer: sent, not yet accepted or sent back for changes. */
export function QuotesScreen() {
  const state = useQuotesScreenState();
  const {
    page,
    status,
    projectId,
    setUrl,
    data,
    isPending,
    isFetching,
    isPlaceholderData,
    error,
    refetch,
  } = state;
  return (
    <>
      <PageHeader
        titleHidden
        title={FLOW_TEXT.quotesScreenText1}
        subtitle={FLOW_TEXT.quotesScreenText2}
      />
      <QuotesFilters state={state} />
      <div className="space-y-4">
        {isPending ? (
          <QuoteListSkeleton />
        ) : error && !data ? (
          <div className="space-y-3">
            <QuoteLoadError
              title={FLOW_TEXT.quotesScreenText3}
              error={error}
              onRetry={() => void refetch()}
              retrying={isFetching}
            />
            {page > 1 && (
              <Button
                type="button"
                variant="ghost"
                className="min-h-11 rounded-[var(--r-md)] px-4"
                onClick={() => void setUrl({ page: 1 })}
              >
                {FLOW_TEXT.quotesScreenText4}
              </Button>
            )}
          </div>
        ) : !data || data.totalElements === 0 ? (
          status || projectId ? (
            <NoQuotesForFilter
              onClear={() => void setUrl({ status: null, projectId: null, page: 1 })}
            />
          ) : (
            <NoQuotesYet />
          )
        ) : (
          <>
            {error && (
              <QuoteStaleNotice
                error={error}
                onRetry={() => void refetch()}
                retrying={isFetching}
              />
            )}
            {/* The list runs at full length in the page column: one scrollbar, not a box scrolling
                inside the page (UI/UX 27/11, sf-04). */}
            <ul className="space-y-3" aria-busy={isPlaceholderData}>
              {data.items.map((quote) => (
                <li key={quote.id}>
                  <QuoteRowCard quote={quote} />
                </li>
              ))}
            </ul>
            <ListPagination
              label={FLOW_TEXT.quotesScreenText5}
              page={data.page}
              totalPages={data.totalPages}
              hasPrevious={data.hasPrevious}
              hasNext={data.hasNext}
              busy={isPlaceholderData}
              onPageChange={(next) => void setUrl({ page: next })}
            />
          </>
        )}
      </div>
    </>
  );
}
