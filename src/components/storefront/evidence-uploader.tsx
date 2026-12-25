"use client";

import { useId, useRef, useState } from "react";
import { ImagePlus } from "lucide-react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

import { EvidenceItemCard, type EvidenceUploaderItem } from "./evidence-uploader-item";

export type { EvidenceUploaderItem, EvidenceUploaderStatus } from "./evidence-uploader-item";

interface EvidenceUploaderProps {
  items: readonly EvidenceUploaderItem[];
  /** Tệp đã qua `validate` và còn chỗ; không truyền thì không chọn thêm được. */
  onAdd?: ((files: File[]) => void) | undefined;
  /** Bỏ một tệp chưa tải xong. */
  onRemove?: ((key: string) => void) | undefined;
  /** Thử lại một tệp hỏng. */
  onRetry?: ((key: string) => void) | undefined;
  /** Tổng số tệp tối đa của ô (kể cả tệp đã có). */
  max: number;
  /** Loại MIME cho hộp chọn tệp của trình duyệt. */
  accept: readonly string[];
  /** Lý do từ chối một tệp (loại, dung lượng); null: nhận. */
  validate: (file: File) => string | null;
  label: string;
  hint?: string | undefined;
  disabled?: boolean | undefined;
  /** Lỗi của form (vd. "Cần ít nhất 1 ảnh"). */
  error?: string | undefined;
}

/**
 * Ô ảnh bằng chứng: chọn nhiều ảnh (máy, camera hoặc kéo thả), xem trước, bỏ ảnh, kiểm từng tệp ngay
 * khi chọn; khi tải lên thì hiện tiến độ, lỗi và nút thử lại theo từng ảnh. Chỉ nhận dữ liệu qua
 * props — không tự gọi API; máy chủ vẫn kiểm lại mọi tệp.
 */
export function EvidenceUploader({
  items,
  onAdd,
  onRemove,
  onRetry,
  max,
  accept,
  validate,
  label,
  hint,
  disabled,
  error,
}: EvidenceUploaderProps) {
  const inputId = useId();
  const hintId = useId();
  const input = useRef<HTMLInputElement>(null);
  const [rejected, setRejected] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const canAdd = !!onAdd && !disabled && items.length < max;

  const add = (picked: FileList | readonly File[] | null) => {
    if (!picked || !onAdd) return;
    let room = max - items.length;
    const accepted: File[] = [];
    const problems: string[] = [];
    for (const file of Array.from(picked)) {
      const refusal = validate(file);
      if (refusal) problems.push(`${file.name}: ${refusal}`);
      else if (room <= 0) problems.push(`Tối đa ${max} ảnh`);
      else {
        accepted.push(file);
        room -= 1;
      }
    }
    setRejected(problems.length > 0 ? [...new Set(problems)].join(" · ") : null);
    if (accepted.length > 0) onAdd(accepted);
    if (input.current) input.current.value = "";
  };

  const message = rejected ?? error;

  return (
    <div className="space-y-2">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <label htmlFor={inputId} className="text-ink-primary text-sm font-medium">
          {label}
        </label>
        <span className="text-ink-tertiary text-xs tabular-nums">
          {items.length}/{max} ảnh
        </span>
      </div>
      {hint ? (
        <p id={hintId} className="text-ink-secondary text-xs">
          {hint}
        </p>
      ) : null}
      {items.length > 0 ? (
        <ul className="grid grid-cols-2 gap-2 sm:grid-cols-4" aria-label="Ảnh đã chọn">
          {items.map((item) => (
            <EvidenceItemCard
              key={item.key}
              item={item}
              disabled={disabled}
              onRemove={onRemove}
              onRetry={onRetry}
            />
          ))}
        </ul>
      ) : null}
      {canAdd ? (
        <div
          onDragOver={(event) => {
            event.preventDefault();
            setDragging(true);
          }}
          onDragLeave={() => setDragging(false)}
          onDrop={(event) => {
            event.preventDefault();
            setDragging(false);
            add(event.dataTransfer.files);
          }}
          className={cn(
            "border-border-strong bg-bg-subtle flex flex-col items-center gap-2 rounded-[var(--r-md)] border border-dashed p-[var(--card-pad)] text-center",
            dragging && "border-accent bg-bg-muted",
          )}
        >
          <ImagePlus aria-hidden className="text-ink-tertiary size-6" />
          <p className="text-ink-secondary text-sm">Kéo thả ảnh vào đây, hoặc</p>
          <Button
            type="button"
            variant="outline"
            className="min-h-11 rounded-[var(--r-md)] px-4"
            aria-describedby={hint ? hintId : undefined}
            onClick={() => input.current?.click()}
          >
            Chọn ảnh
          </Button>
        </div>
      ) : null}
      <input
        ref={input}
        id={inputId}
        type="file"
        accept={accept.join(",")}
        multiple
        disabled={!canAdd}
        className="sr-only"
        onChange={(event) => add(event.target.files)}
      />
      {message ? (
        <p role="alert" className="text-danger-ink text-xs">
          {message}
        </p>
      ) : null}
    </div>
  );
}
