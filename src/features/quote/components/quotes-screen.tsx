"use client";

import { DealRowsSkeleton } from "@/components/storefront/desk/deal-row";
import { ListPagination } from "@/components/storefront/list-pagination";
import { Button } from "@/components/ui/button";
import { useFirstWait } from "@/hooks/use-first-wait";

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

import type { ReactNode } from "react";

interface AskedRow {
  id: string;
  projectId: string;
  row: ReactNode;
}

/** What was asked for and has no quote, read by the page: the designs it is for are another feature's. */
export interface AskedForQuote {
  /** With us still. */
  waiting: readonly AskedRow[];
  /** Closed by us without one. */
  turnedDown: readonly AskedRow[];
  isPending: boolean;
  /** Said over the list when some could not be read. */
  notice?: ReactNode;
}

const NOTHING_ASKED: AskedForQuote = { waiting: [], turnedDown: [], isPending: false };

/** How long the quotes are held back for what heads them: shown before it, they would move away under the hand. */
const HELD_MS = 2_500;

const rowsClass = "border-border-default border-t";

function Rows({ rows }: { rows: readonly AskedRow[] }) {
  return rows.map(({ id, row }) => <li key={id}>{row}</li>);
}

/**
 * Every quote sent to the customer, one line each, the newest first; "Chờ Quý khách" is those not answered yet. At the
 * head of them all stands what was asked for and is still with us, and after the last what we closed without a quote.
 */
export function QuotesScreen({ asked = NOTHING_ASKED }: { asked?: AskedForQuote }) {
  const state = useQuotesScreenState();
  const { page, status, projectId, setUrl, data, isPending, isFetching, error, refetch } = state;
  const held = useFirstWait(asked.isPending, HELD_MS);
  // None of what was asked waits for the customer or has a state of a quote: told in the list of them all alone.
  const heads = !status && page === 1;
  const reading = heads && asked.isPending;
  const ofProject = (one: AskedRow) => !projectId || one.projectId === projectId;
  const waiting = heads ? asked.waiting.filter(ofProject) : [];
  const turnedDown = status || data?.hasNext ? [] : asked.turnedDown.filter(ofProject);
  const quotes = data?.items ?? [];
  const empty = data?.totalElements === 0 && !reading && waiting.length + turnedDown.length === 0;
  const every = !status && !projectId;
  return (
    <>
      <section aria-labelledby="quotes-list" className="space-y-4">
        <h2 id="quotes-list" className="sr-only">
          Danh sách báo giá
        </h2>
        {empty && every && !asked.notice ? null : <QuotesFilters state={state} />}
        {heads ? asked.notice : null}
        {isPending || (reading && held) ? (
          <QuoteListSkeleton />
        ) : (
          <>
            {error && !data ? (
              <QuoteLoadError
                title="Chưa tải được danh sách báo giá"
                error={error}
                onRetry={() => void refetch()}
                retrying={isFetching}
              />
            ) : null}
            {error && !data && page > 1 ? (
              <Button type="button" variant="ghost" onClick={() => void setUrl({ page: 1 })}>
                Về trang đầu
              </Button>
            ) : null}
            {error && data ? (
              <QuoteStaleNotice
                error={error}
                onRetry={() => void refetch()}
                retrying={isFetching}
              />
            ) : null}
            {reading ? <DealRowsSkeleton label="Đang tải các yêu cầu báo giá" rows={1} /> : null}
            {waiting.length + quotes.length > 0 ? (
              <ul className={rowsClass} aria-busy={state.isPlaceholderData}>
                <Rows rows={waiting} />
                {quotes.map((quote) => (
                  <li key={quote.id}>
                    <QuoteRow quote={quote} />
                  </li>
                ))}
              </ul>
            ) : null}
            {empty && every ? <NoQuotesYet /> : null}
            {empty && !every ? (
              <NoQuotesForFilter
                onClear={() => void setUrl({ status: null, projectId: null, page: 1 })}
              />
            ) : null}
            {data ? (
              <ListPagination
                label="Phân trang báo giá"
                page={data.page}
                totalPages={data.totalPages}
                hasPrevious={data.hasPrevious}
                hasNext={data.hasNext}
                busy={state.isPlaceholderData}
                onPageChange={(next) => void setUrl({ page: next })}
              />
            ) : null}
          </>
        )}
      </section>
      {turnedDown.length > 0 && !isPending ? (
        <section aria-labelledby="quotes-turned-down" className="mt-12">
          <h2 id="quotes-turned-down" className="text-sub font-semibold">
            Yêu cầu đã đóng, không có báo giá
          </h2>
          <ul className={`${rowsClass} mt-4`}>
            <Rows rows={turnedDown} />
          </ul>
        </section>
      ) : null}
    </>
  );
}
