"use client";

import { useEffect, useMemo } from "react";
import Image from "next/image";
import { AlertCircle, CheckCircle2, Loader2, RotateCcw, X } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Progress } from "@/components/ui/progress";
import { cn } from "@/lib/cn";

export type EvidenceUploaderStatus = "ready" | "queued" | "working" | "done" | "failed";

/** Một tệp trên ô chọn ảnh: chỉ chọn (`ready`) hoặc đang / đã tải lên. */
export interface EvidenceUploaderItem {
  key: string;
  file: File;
  status: EvidenceUploaderStatus;
  /** 0–100 khi đang tải. */
  progress?: number | undefined;
  /** Việc đang làm, tiếng Việt ("Đang tải lên…"). */
  activity?: string | null | undefined;
  error?: string | null | undefined;
}

function Thumbnail({ file }: { file: File }) {
  const url = useMemo(() => URL.createObjectURL(file), [file]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  // Ảnh cục bộ (blob:): không qua bộ tối ưu ảnh của Next.
  return (
    <Image src={url} alt={file.name} fill unoptimized sizes="10rem" className="object-cover" />
  );
}

/** Một ảnh của ô ảnh bằng chứng: xem trước, trạng thái tải, lỗi và nút thử lại / bỏ. */
export function EvidenceItemCard({
  item,
  disabled,
  onRemove,
  onRetry,
}: {
  item: EvidenceUploaderItem;
  disabled: boolean | undefined;
  onRemove: ((key: string) => void) | undefined;
  onRetry: ((key: string) => void) | undefined;
}) {
  const working = item.status === "working" || item.status === "queued";
  const removable = onRemove && item.status !== "working" && item.status !== "done";
  return (
    <li
      className={cn(
        "border-border-default bg-bg-surface overflow-hidden rounded-[var(--r-md)] border",
        item.status === "failed" && "border-danger",
      )}
    >
      <div className="bg-bg-subtle relative aspect-square">
        <Thumbnail file={item.file} />
        {item.status === "done" ? (
          <span className="bg-bg-surface text-positive absolute top-1 left-1 rounded-full">
            <CheckCircle2 aria-hidden className="size-5" />
          </span>
        ) : null}
        {removable ? (
          <Button
            type="button"
            size="icon"
            variant="secondary"
            disabled={disabled}
            className="absolute top-1 right-1 size-8 rounded-full"
            aria-label={`Bỏ ảnh ${item.file.name}`}
            onClick={() => onRemove(item.key)}
          >
            <X aria-hidden className="size-4" />
          </Button>
        ) : null}
      </div>
      <div className="space-y-1.5 p-2" aria-live="polite">
        <p className="text-ink-secondary truncate text-xs" title={item.file.name}>
          {item.file.name}
        </p>
        {working ? (
          <>
            <p className="text-ink-tertiary flex items-center gap-1 text-xs">
              <Loader2 aria-hidden className="size-3 animate-spin" />
              {item.activity ?? "Đang chờ tải lên"}
            </p>
            <Progress
              value={item.progress ?? 0}
              role="progressbar"
              aria-label={`Tiến độ tải ${item.file.name}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={item.progress ?? 0}
            />
          </>
        ) : null}
        {item.status === "done" ? <p className="text-positive-ink text-xs">Đã tải lên</p> : null}
        {item.status === "failed" ? (
          <>
            <p role="alert" className="text-danger-ink flex items-start gap-1 text-xs">
              <AlertCircle aria-hidden className="mt-0.5 size-3 shrink-0" />
              {item.error ?? "Chưa tải được ảnh này."}
            </p>
            {onRetry ? (
              <Button
                type="button"
                variant="outline"
                size="sm"
                disabled={disabled}
                className="min-h-11 w-full rounded-[var(--r-md)]"
                onClick={() => onRetry(item.key)}
              >
                <RotateCcw aria-hidden className="mr-1 size-4" />
                Thử lại
              </Button>
            ) : null}
          </>
        ) : null}
      </div>
    </li>
  );
}
