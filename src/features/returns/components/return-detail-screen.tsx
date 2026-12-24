"use client";

import { useState } from "react";
import { notFound } from "next/navigation";

import { Alert, ConfirmDialog } from "@/components/shared";
import { DocumentDownloadButton } from "@/components/storefront/document-download-button";
import { Button } from "@/components/ui/button";
import { getMyReturnReceiptVoucher } from "@/lib/documents";
import {
  RETURN_REASON_LABEL,
  describeReturnError,
  canWithdrawReturn,
  withdrawHeldByCount,
  goodsReceived,
  isReturnNotFound,
  isWithdrawable,
  useCancelMyReturn,
  useMyReturn,
} from "@/lib/returns";
import { beId } from "@/lib/validation/primitives";

import { ReturnDetailHeader } from "./return-detail-header";
import { ReturnNextStep } from "./return-next-step";
import { ReturnHistoryCard, ReturnLinesCard, ReturnMoneyCard } from "./return-detail-sections";
import { ReturnPhotosCard } from "./return-photos-card";
import { ReturnDetailSkeleton, ReturnLoadError } from "./return-states";

const isId = (value: string) => beId().safeParse(value).success;

export function ReturnDetailScreen({ returnId: raw }: { returnId: string }) {
  const returnId = raw.toLowerCase();
  const valid = isId(returnId);
  const { data: request, isPending, isFetching, error, refetch } = useMyReturn(returnId, valid);
  const withdraw = useCancelMyReturn();
  const [confirming, setConfirming] = useState(false);

  if (!valid || isReturnNotFound(error)) notFound();
  if (isPending) return <ReturnDetailSkeleton />;
  if (!request) {
    return (
      <ReturnLoadError
        title="Không tải được yêu cầu trả hàng"
        error={error}
        onRetry={() => void refetch()}
        retrying={isFetching}
      />
    );
  }

  return (
    <div className="space-y-5">
      <ReturnDetailHeader request={request} />

      <div role="status">
        <ReturnNextStep request={request} />
      </div>
      {withdraw.error ? (
        <Alert tone="danger" title="Chưa rút được yêu cầu">
          {describeReturnError(withdraw.error)}
        </Alert>
      ) : null}

      <div className="grid gap-5 lg:grid-cols-[minmax(0,1fr)_21rem] lg:items-start">
        <div className="min-w-0 space-y-5">
          <section className="border-border-default bg-bg-surface space-y-1 rounded-[var(--r-lg)] border p-[var(--card-pad)] text-sm shadow-[var(--card-shadow)]">
            <p className="text-ink-tertiary text-xs">Lý do</p>
            <p className="text-ink-primary font-medium">
              {RETURN_REASON_LABEL[request.reasonCode]}
            </p>
            {request.description ? (
              <p className="text-ink-secondary whitespace-pre-line">{request.description}</p>
            ) : null}
          </section>
          <ReturnLinesCard request={request} />
          <ReturnPhotosCard request={request} />
        </div>
        <div className="space-y-5">
          <ReturnMoneyCard request={request} />
          {goodsReceived(request) ? (
            // Mẫu 01-VT of what the warehouse confirmed received (documents/endpoints.md 3c).
            <DocumentDownloadButton
              kind="returnReceiptVoucher"
              className="w-full"
              label="Tải phiếu nhập kho"
              ariaLabel={`Tải phiếu nhập kho hàng trả ${request.rmaNumber}`}
              load={() => getMyReturnReceiptVoucher(request.id, request.rmaNumber)}
            />
          ) : null}
          <ReturnHistoryCard request={request} />
          {canWithdrawReturn(request) ? (
            <Button
              type="button"
              variant="outline"
              className="border-border-strong text-danger-ink hover:bg-bg-subtle min-h-11 w-full rounded-[var(--r-md)]"
              disabled={withdraw.isPending}
              onClick={() => setConfirming(true)}
            >
              {withdraw.isPending ? "Đang rút..." : "Rút yêu cầu trả hàng"}
            </Button>
          ) : withdrawHeldByCount(request) ? (
            // WF-05 BE-23: the warehouse is counting a parcel on a draft receipt.
            <p className="text-ink-secondary text-sm">
              Kho đang kiểm đếm một thùng hàng trả của yêu cầu này nên tạm thời chưa rút được yêu
              cầu. Khi kho xác nhận hoặc hủy lần kiểm đếm, trang sẽ cập nhật.
            </p>
          ) : isWithdrawable(request.status) ? (
            // A parcel is already in the warehouse (WF-05 TH-3): Sales settle what came back.
            <p className="text-ink-secondary text-sm">
              Kho đã nhận một phần hàng nên không rút được yêu cầu.
            </p>
          ) : null}
        </div>
      </div>

      <ConfirmDialog
        open={confirming}
        onOpenChange={setConfirming}
        title="Rút yêu cầu trả hàng?"
        description="Yêu cầu sẽ đóng lại và đơn tiếp tục chờ hoàn tất. Nếu cần trả hàng sau này, bạn phải gửi yêu cầu mới trong hạn đổi / trả."
        confirmLabel="Rút yêu cầu"
        onConfirm={() => withdraw.mutate({ returnId: request.id })}
      />
    </div>
  );
}
