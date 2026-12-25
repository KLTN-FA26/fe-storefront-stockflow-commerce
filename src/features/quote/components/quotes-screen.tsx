"use client";

import { ListPagination } from "@/components/storefront/list-pagination";
import { Button } from "@/components/ui/button";

import { QuoteRow } from "./quote-row";
import {
  NoQuotesForFilter,
  NoQuotesYet,
  QuoteListSkeleton,
  QuoteLoadError,
  QuoteStaleNotice,
} from "./quote-states";
import { QuotesFilters } from "./quotes-filters";
import { useQuotesScreenState } from "./use-quotes-screen-state";

/** Every quote sent to the customer, one line each, the newest first; "Chờ Quý khách" is those not answered yet. */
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
  const none = !status && !projectId && data?.totalElements === 0;
  return (
    <section aria-labelledby="quotes-list" className="space-y-4">
      <h2 id="quotes-list" className="sr-only">
        Danh sách báo giá
      </h2>
      {none ? null : <QuotesFilters state={state} />}
      {isPending ? (
        <QuoteListSkeleton />
      ) : error && !data ? (
        <div className="space-y-3">
          <QuoteLoadError
            title="Chưa tải được danh sách báo giá"
            error={error}
            onRetry={() => void refetch()}
            retrying={isFetching}
          />
          {page > 1 && (
            <Button type="button" variant="ghost" onClick={() => void setUrl({ page: 1 })}>
              Về trang đầu
            </Button>
          )}
        </div>
      ) : !data || data.totalElements === 0 ? (
        none ? (
          <NoQuotesYet />
        ) : (
          <NoQuotesForFilter
            onClear={() => void setUrl({ status: null, projectId: null, page: 1 })}
          />
        )
      ) : (
        <>
          {error && (
            <QuoteStaleNotice error={error} onRetry={() => void refetch()} retrying={isFetching} />
          )}
          <ul className="border-border-default border-t" aria-busy={isPlaceholderData}>
            {data.items.map((quote) => (
              <li key={quote.id}>
                <QuoteRow quote={quote} />
              </li>
            ))}
          </ul>
          <ListPagination
            label="Phân trang báo giá"
            page={data.page}
            totalPages={data.totalPages}
            hasPrevious={data.hasPrevious}
            hasNext={data.hasNext}
            busy={isPlaceholderData}
            onPageChange={(next) => void setUrl({ page: next })}
          />
        </>
      )}
    </section>
  );
}
