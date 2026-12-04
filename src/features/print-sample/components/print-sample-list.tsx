"use client";

import { PRINT_SAMPLE_CONFIG, PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { listedRounds, useMyPrintSamples } from "@/lib/print-samples";

import { ListPagination } from "@/components/storefront/list-pagination";

import { PrintSampleRoundRow } from "./print-sample-round-row";
import {
  NoPrintSamplesYet,
  PrintSampleListSkeleton,
  PrintSampleLoadError,
} from "./print-sample-states";

interface PrintSampleListProps {
  page: number;
  onPageChange: (page: number) => void;
}

/**
 * The customer's rounds: every round waiting for an answer first (K12), then the others as the BE orders them, each
 * production order's newest first; a waiting one asks to be looked at and answered, and each names its order.
 */
export function PrintSampleList({ page, onPageChange }: PrintSampleListProps) {
  const query = useMyPrintSamples({ page, size: PRINT_SAMPLE_CONFIG.pageSize });
  const { data, isPending, isFetching, isPlaceholderData, error, refetch } = query;

  if (isPending) return <PrintSampleListSkeleton />;
  if (error && !data) {
    return (
      <PrintSampleLoadError error={error} onRetry={() => void refetch()} retrying={isFetching} />
    );
  }
  if (!data || data.totalElements === 0) return <NoPrintSamplesYet />;

  return (
    <>
      <ul className="space-y-3" aria-label={L.listLabel} aria-busy={isPlaceholderData}>
        {listedRounds(data.items).map(({ round, waiting, orderNumber }) => (
          <li key={round.id}>
            <PrintSampleRoundRow round={round} waiting={waiting} orderNumber={orderNumber} />
          </li>
        ))}
      </ul>
      <ListPagination
        label={L.pagination}
        page={data.page}
        totalPages={data.totalPages}
        hasPrevious={data.hasPrevious}
        hasNext={data.hasNext}
        busy={isPlaceholderData}
        onPageChange={onPageChange}
      />
    </>
  );
}
