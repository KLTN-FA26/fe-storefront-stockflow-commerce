"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { Alert } from "@/components/shared";
import { EvidenceUploader } from "@/components/storefront/evidence-uploader";
import { Button } from "@/components/ui/button";
import {
  RETURN_PHOTO_MAX_COUNT,
  RETURN_PHOTO_TYPES,
  describeEvidenceRefusal,
  evidenceItemView,
  type CustomerReturn,
  type EvidenceItem,
} from "@/lib/returns";

interface ReturnSubmissionProgressProps {
  /** The return already opened: it exists whatever happens to its photos. */
  request: CustomerReturn;
  items: readonly EvidenceItem[];
  busy: boolean;
  onRetry: (key?: string) => void;
  onDiscard: (key: string) => void;
}

/**
 * After the return is opened: its photos going up one by one. A photo that failed is retried on its
 * own (the return is never opened again); the return's page can take more photos while Sales have
 * not decided (`acceptsPhotos`).
 */
export function ReturnSubmissionProgress({
  request,
  items,
  busy,
  onRetry,
  onDiscard,
}: ReturnSubmissionProgressProps) {
  const failed = items.filter((item) => item.status === "failed").length;
  const done = items.filter((item) => item.status === "done").length;
  const detail = STORE_ROUTES.account.returns.detail(request.id);

  return (
    <div className="space-y-5">
      {failed > 0 && !busy ? (
        <Alert tone="warning" title={`Đã tạo yêu cầu ${request.rmaNumber}, nhưng ảnh chưa gửi đủ`}>
          {failed} / {items.length} ảnh chưa tải lên được. Yêu cầu đã được ghi nhận và chuyển tới
          Sale, nhưng Sale cần ảnh của vấn đề để duyệt. Hãy thử lại các ảnh lỗi bên dưới, hoặc thêm
          ảnh sau ở trang yêu cầu. Không cần gửi lại yêu cầu.
        </Alert>
      ) : (
        <Alert tone="info" title={`Đã tạo yêu cầu ${request.rmaNumber}`}>
          Đang tải ảnh lên: {done} / {items.length} ảnh xong. Vui lòng giữ trang này mở đến khi tải
          xong.
        </Alert>
      )}
      <section
        className="border-border-default bg-bg-surface space-y-4 rounded-[var(--r-lg)] border p-[var(--card-pad)] shadow-[var(--card-shadow)]"
        aria-labelledby="return-upload-heading"
      >
        <h2
          id="return-upload-heading"
          className="font-display text-ink-primary text-base font-semibold"
        >
          Ảnh vấn đề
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
      <div className="flex flex-wrap gap-3">
        {failed > 0 ? (
          <Button
            type="button"
            className="min-h-11 rounded-[var(--r-md)] px-5"
            disabled={busy}
            onClick={() => onRetry()}
          >
            {busy ? "Đang tải ảnh..." : `Thử lại ${failed} ảnh lỗi`}
          </Button>
        ) : null}
        <Button asChild variant="outline" className="min-h-11 rounded-[var(--r-md)] px-5">
          <Link href={detail}>{failed > 0 ? "Để sau, xem yêu cầu" : "Xem yêu cầu"}</Link>
        </Button>
      </div>
    </div>
  );
}
