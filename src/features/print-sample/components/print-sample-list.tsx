"use client";

import { OrderListFrame } from "@/components/storefront/desk/order-list-frame";
import { ListPagination } from "@/components/storefront/list-pagination";
import { PRINT_SAMPLE_CONFIG, PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { cn } from "@/lib/cn";
import { useMyPrintSamples } from "@/lib/print-samples";

import { sampleEntries } from "../samples";
import {
  NoPrintSamplesYet,
  PrintSampleListSkeleton,
  PrintSampleLoadError,
} from "./print-sample-states";
import { SampleRow } from "./sample-row";
import { WaitingSample, shareOfRow } from "./waiting-sample";

interface PrintSampleListProps {
  page: number;
  onPageChange: (page: number) => void;
}

/**
 * The customer's samples: those that wait for an answer first and large (K12), the others as the BE orders them, one
 * line each. A production order stands here once, at its latest round; the earlier ones are in its room.
 */
export function PrintSampleList({ page, onPageChange }: PrintSampleListProps) {
  const query = useMyPrintSamples({ page, size: PRINT_SAMPLE_CONFIG.pageSize });
  const { data, isPending, isFetching, isPlaceholderData, error, refetch } = query;

  if (isPending) return <PrintSampleListSkeleton />;
  if (error && !data) {
    return (
      <OrderListFrame title={L.navLabel}>
        <PrintSampleLoadError error={error} onRetry={() => void refetch()} retrying={isFetching} />
      </OrderListFrame>
    );
  }
  if (!data || data.totalElements === 0) {
    return (
      <OrderListFrame title={L.navLabel}>
        <NoPrintSamplesYet />
      </OrderListFrame>
    );
  }

  const { waiting, settled } = sampleEntries(data.items);
  return (
    <OrderListFrame
      title={L.navLabel}
      head={
        <p className="text-lead">
          {waiting.length > 0
            ? `Có ${waiting.length} mẫu đang chờ Quý khách.`
            : "Không có mẫu nào đang chờ Quý khách."}
        </p>
      }
    >
      <div aria-busy={isPlaceholderData}>
        {waiting.length > 0 ? (
          <ul
            aria-label={L.status.WAITING}
            className="flex flex-col gap-x-10 gap-y-10 overflow-x-clip pt-3 lg:-ml-10 lg:flex-row lg:flex-wrap"
          >
            {waiting.map((entry, index) => (
              <li
                key={entry.sample.productionOrderId}
                style={shareOfRow(entry)}
                // A line between two samples; the one that starts a row has its own cut off by the list's edge.
                className="lg:border-border-default min-w-0 lg:-ml-px lg:[flex:var(--share)] lg:border-l lg:pl-10"
              >
                <WaitingSample entry={entry} first={index === 0} alone={waiting.length === 1} />
              </li>
            ))}
          </ul>
        ) : null}
        {settled.length > 0 ? (
          <>
            <h2 className="sr-only">Các mẫu khác</h2>
            <ul className={cn("border-border-default border-t", waiting.length > 0 && "mt-12")}>
              {settled.map((entry) => (
                <li key={entry.sample.productionOrderId}>
                  <SampleRow entry={entry} />
                </li>
              ))}
            </ul>
          </>
        ) : null}
      </div>
      <ListPagination
        label="Phân trang mẫu in"
        page={data.page}
        totalPages={data.totalPages}
        hasPrevious={data.hasPrevious}
        hasNext={data.hasNext}
        busy={isPlaceholderData}
        onPageChange={onPageChange}
      />
    </OrderListFrame>
  );
}
