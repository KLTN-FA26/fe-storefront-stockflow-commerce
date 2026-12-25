"use client";

import { useEffect, useMemo, useState } from "react";
import Image from "next/image";
import { ImageOff, RotateCcw, X } from "lucide-react";

import { Progress } from "@/components/ui/progress";
import { onTone } from "@/constants/tones";
import { cn } from "@/lib/cn";

export type EvidenceUploaderStatus = "ready" | "queued" | "working" | "done" | "failed";

/** A file of the uploader: only picked (`ready`), or on its way. */
export interface EvidenceUploaderItem {
  key: string;
  file: File;
  status: EvidenceUploaderStatus;
  /** 0 to 100 while it goes up. */
  progress?: number | undefined;
  /** What is being done with it, in Vietnamese ("Đang tải lên 40%"). */
  activity?: string | null | undefined;
  error?: string | null | undefined;
}

/** One photo of a claim, wherever it stands: as a phone held upright takes it, large enough to see the fault on. */
export const evidenceTile =
  "relative block aspect-[4/5] w-full overflow-hidden rounded-[var(--r-sm)]";
/** What shows round a photo that does not fill its field: a plain grey, as behind a thing one photographs. */
export const EVIDENCE_GROUND = "clear";
export const EVIDENCE_TILE_SIZES = "(min-width: 64rem) 22vw, 45vw";

function Preview({ file }: { file: File }) {
  const url = useMemo(() => URL.createObjectURL(file), [file]);
  useEffect(() => () => URL.revokeObjectURL(url), [url]);
  // Its name says it is a photo, and it does not open as one: known here, before anybody has to refuse it.
  const [unreadable, setUnreadable] = useState(false);
  if (unreadable)
    return (
      <span
        role="alert"
        className="absolute inset-0 flex flex-col items-center justify-center gap-1 p-4 text-center"
      >
        <ImageOff aria-hidden="true" className="mb-2 size-8" strokeWidth={1.5} />
        <span className="text-support font-semibold text-pretty">Không mở được ảnh này</span>
        <span className="text-note text-ink-secondary text-pretty">
          Quý khách chọn ảnh khác giúp chúng tôi.
        </span>
      </span>
    );
  // A local picture (blob:) does not go through Next's image optimiser.
  return (
    <Image
      src={url}
      alt={file.name}
      fill
      unoptimized
      sizes={EVIDENCE_TILE_SIZES}
      onError={() => setUnreadable(true)}
      className="object-cover"
    />
  );
}

/** One photo of the uploader: its preview, how far it is on its way, and the way to drop it or to try again. */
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
  const { status, file } = item;
  const working = status === "working" || status === "queued";
  const removable = onRemove && status !== "working" && status !== "done";
  return (
    <li className="min-w-0">
      <span
        {...onTone(EVIDENCE_GROUND)}
        className={cn(
          evidenceTile,
          "bg-bg-surface text-ink-primary",
          status === "failed" && "ring-danger ring-2",
        )}
      >
        <Preview file={file} />
        {removable ? (
          <button
            type="button"
            disabled={disabled}
            aria-label={`Bỏ ảnh ${file.name}`}
            className="bg-stock-ink/75 text-stock-white hover:bg-stock-ink absolute top-2 right-2 grid size-11 cursor-pointer place-items-center rounded-[var(--r-sm)] transition-colors disabled:cursor-default disabled:opacity-50"
            onClick={() => onRemove(item.key)}
          >
            <X aria-hidden="true" className="size-5" />
          </button>
        ) : null}
      </span>
      <div className="text-note mt-2" aria-live="polite">
        {working ? (
          <>
            <Progress
              role="progressbar"
              value={item.progress ?? 0}
              aria-label={`Tiến độ tải ${file.name}`}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={item.progress ?? 0}
            />
            <p className="text-ink-secondary mt-1.5 tabular-nums">
              {item.activity ?? "Đang chờ tải lên"}
            </p>
          </>
        ) : null}
        {status === "done" ? <p className="font-medium">Đã tải lên</p> : null}
        {status === "failed" ? (
          <>
            <p role="alert" className="text-danger-ink font-medium text-pretty">
              {item.error ?? "Chưa tải được ảnh này."}
            </p>
            {onRetry ? (
              <button
                type="button"
                disabled={disabled}
                className="-mx-1 inline-flex min-h-11 cursor-pointer items-center gap-1.5 px-1 font-semibold underline underline-offset-4 disabled:cursor-default disabled:opacity-50"
                onClick={() => onRetry(item.key)}
              >
                <RotateCcw aria-hidden="true" className="size-4" />
                Thử lại
              </button>
            ) : null}
          </>
        ) : null}
      </div>
    </li>
  );
}
