"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { cta } from "@/components/storefront/cta";
import { DeskBack, DeskCover, DeskTitle, deskColumn } from "@/components/storefront/desk/desk-page";
import { EvidenceUploader } from "@/components/storefront/evidence-uploader";
import { cn } from "@/lib/cn";
import {
  RETURN_PHOTO_MAX_COUNT,
  RETURN_PHOTO_TYPES,
  RETURN_REASON_LABEL,
  describeEvidenceRefusal,
  evidenceItemView,
  type CustomerReturn,
  type EvidenceItem,
} from "@/lib/returns";

import { ReturnRequestSlip } from "./return-request-slip";

import type { SlipGoods } from "./slip-goods";

/**
 * Once the claim is opened: its photos going up one by one. One that failed is tried again by itself, the claim is never
 * opened twice; the claim's own page takes more photos for as long as nobody has decided on it (`acceptsPhotos`).
 */
export function ReturnSubmissionProgress({
  request,
  goods,
  items,
  busy,
  onRetry,
  onDiscard,
}: {
  /** The claim: it exists whatever happens to its photos. */
  request: CustomerReturn;
  goods: readonly SlipGoods[];
  items: readonly EvidenceItem[];
  busy: boolean;
  onRetry: (key?: string) => void;
  onDiscard: (key: string) => void;
}) {
  const failed = items.filter((item) => item.status === "failed").length;
  const done = items.filter((item) => item.status === "done").length;
  const stuck = failed > 0 && !busy;

  return (
    <div data-full="">
      <DeskCover tone="moss">
        <DeskBack href={STORE_ROUTES.account.orders.detail(request.orderId)}>
          {request.orderNumber ? `Đơn ${request.orderNumber}` : "Về đơn hàng"}
        </DeskBack>
        <div role="status">
          <DeskTitle className="mt-1">
            {stuck ? `${failed} ảnh chưa gửi được` : "Đang gửi ảnh"}
          </DeskTitle>
          <p className="text-lead mt-1 max-w-[36em] text-pretty">
            {stuck
              ? `Yêu cầu ${request.rmaNumber} đã được ghi nhận, nhưng ảnh chưa gửi đủ. Chúng tôi cần ảnh chụp lỗi để duyệt; Quý khách không cần gửi lại yêu cầu.`
              : `Yêu cầu ${request.rmaNumber} đã được ghi nhận, ${done}/${items.length} ảnh đã lên. Quý khách giữ trang này mở đến khi gửi xong.`}
          </p>
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3">
          {failed > 0 ? (
            <button
              type="button"
              disabled={busy}
              onClick={() => onRetry()}
              className={cn(
                cta({ size: "screen" }),
                "cursor-pointer disabled:cursor-default disabled:opacity-50",
              )}
            >
              {busy ? "Đang gửi ảnh..." : `Thử lại ${failed} ảnh lỗi`}
            </button>
          ) : null}
          <Link
            href={STORE_ROUTES.account.returns.detail(request.id)}
            className={cta({ size: "screen", look: "outline" })}
          >
            {failed > 0 ? "Để sau, xem yêu cầu" : "Xem yêu cầu"}
          </Link>
        </div>
      </DeskCover>
      <div
        className={cn(
          deskColumn,
          "grid gap-x-16 gap-y-12 pt-10 pb-20 lg:grid-cols-[minmax(0,1fr)_24rem] lg:items-start",
        )}
      >
        <section aria-labelledby="return-upload-heading" className="min-w-0">
          <h2 id="return-upload-heading" className="text-section mb-5 font-semibold">
            Ảnh chụp lỗi
          </h2>
          <EvidenceUploader
            items={items.map(evidenceItemView)}
            onRetry={(key) => onRetry(key)}
            onRemove={(key) => onDiscard(key)}
            max={RETURN_PHOTO_MAX_COUNT}
            accept={RETURN_PHOTO_TYPES}
            validate={describeEvidenceRefusal}
            label="Ảnh chụp lỗi hoặc hư hỏng"
            disabled={busy}
          />
        </section>
        <aside className="min-w-0">
          <ReturnRequestSlip
            goods={goods}
            reason={RETURN_REASON_LABEL[request.reasonCode]}
            photos={items.length}
          />
        </aside>
      </div>
    </div>
  );
}
