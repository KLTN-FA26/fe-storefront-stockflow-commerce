"use client";

import { notFound } from "next/navigation";
import { useRef } from "react";

import { deskColumn } from "@/components/storefront/desk/desk-page";
import { HistoryFold } from "@/components/storefront/desk/history-fold";
import { DocumentDownloadButton } from "@/components/storefront/document-download-button";
import { ProgressSteps } from "@/components/storefront/progress-steps";
import { bringIntoView } from "@/lib/bring-into-view";
import { cn } from "@/lib/cn";
import { getMyReturnReceiptVoucher } from "@/lib/documents";
import { formatDateTime } from "@/lib/format/date";
import { goodsReceived, isReturnNotFound, useMyReturn, type CustomerReturn } from "@/lib/returns";
import { beId } from "@/lib/validation/primitives";

import { returnedGoods, useOrderLines, type OrderLines } from "../goods";
import { historyLabel, returnWay } from "../progress";
import { ReturnClaim } from "./return-claim";
import { ReturnCover } from "./return-cover";
import { ReturnSlip } from "./return-slip";
import { ReturnDetailError, ReturnDetailSkeleton } from "./return-states";
import { ReturnWithdrawal } from "./return-withdrawal";

const isId = (value: string) => beId().safeParse(value).success;

function ReturnDetail({
  request,
  ordered,
}: {
  request: CustomerReturn;
  ordered: OrderLines | undefined;
}) {
  const claim = useRef<HTMLElement>(null);
  const goods = returnedGoods(request, ordered);
  const way = returnWay(request);
  // The cover's button leads down to the photos, and to the field that takes them.
  const toPhotos = () => {
    bringIntoView(claim.current);
    claim.current?.querySelector<HTMLInputElement>("input[type=file]")?.focus({
      preventScroll: true,
    });
  };

  return (
    <div data-full="">
      <ReturnCover request={request} goods={goods} onAddPhoto={toPhotos} />
      <div
        className={cn(
          deskColumn,
          "grid gap-x-16 gap-y-12 pt-10 pb-20 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start",
        )}
      >
        <div className="min-w-0 space-y-12">
          {way.length > 0 ? (
            // A return that ended early keeps its steps as long as those of a whole one.
            <div className={cn(way.length === 2 && "sm:w-1/2", way.length === 3 && "sm:w-3/4")}>
              <ProgressSteps steps={way} ariaLabel="Các bước của yêu cầu trả hàng" />
            </div>
          ) : null}
          <ReturnClaim ref={claim} request={request} />
        </div>
        <aside className="min-w-0 space-y-8 lg:sticky lg:top-[calc(var(--header-h)+1.5rem)]">
          <ReturnSlip request={request} goods={goods} />
          {goodsReceived(request) ? (
            // Mẫu 01-VT of what the warehouse confirmed received (documents/endpoints.md 3c).
            <DocumentDownloadButton
              kind="returnReceiptVoucher"
              label="Tải phiếu nhập kho"
              ariaLabel={`Tải phiếu nhập kho hàng trả ${request.rmaNumber}`}
              load={() => getMyReturnReceiptVoucher(request.id, request.rmaNumber)}
            />
          ) : null}
          <ReturnWithdrawal request={request} />
          <HistoryFold
            title="Lịch sử"
            items={(request.history ?? []).map(({ status, occurredAt }, index) => ({
              id: `${status}-${index}`,
              label: historyLabel(status, request),
              time: formatDateTime(occurredAt),
            }))}
          />
        </aside>
      </div>
    </div>
  );
}

/** One request to send goods back (kltn-docs 17 §4.10), from asking to the refund. */
export function ReturnDetailScreen({ returnId: raw }: { returnId: string }) {
  const returnId = raw.toLowerCase();
  const valid = isId(returnId);
  const { data: request, isPending, isFetching, error, refetch } = useMyReturn(returnId, valid);
  const ordered = useOrderLines(request?.orderId);

  if (!valid || isReturnNotFound(error)) notFound();
  // The goods are named by the order: waited for, so the title does not change under the reader's eyes.
  if (isPending || (request && ordered.isPending)) return <ReturnDetailSkeleton />;
  if (!request) {
    return <ReturnDetailError error={error} onRetry={() => void refetch()} retrying={isFetching} />;
  }
  return <ReturnDetail request={request} ordered={ordered.data} />;
}
