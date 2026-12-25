"use client";

import { useId, useRef, useState, type DragEvent, type ReactNode } from "react";
import { ImagePlus } from "lucide-react";

import { cn } from "@/lib/cn";

import {
  EvidenceItemCard,
  evidenceTile,
  type EvidenceUploaderItem,
} from "./evidence-uploader-item";

export type { EvidenceUploaderItem, EvidenceUploaderStatus } from "./evidence-uploader-item";

interface EvidenceUploaderProps {
  items: readonly EvidenceUploaderItem[];
  /** Files that passed `validate` and still have a place; without it nothing can be added. */
  onAdd?: ((files: File[]) => void) | undefined;
  /** Drops a file that has not gone up. */
  onRemove?: ((key: string) => void) | undefined;
  /** Tries a failed file again. */
  onRetry?: ((key: string) => void) | undefined;
  /** How many files the field takes in all, those in `items` and those `taken` included. */
  max: number;
  /** How many of them are there already (`before`). */
  taken?: number;
  /** MIME types for the browser's file dialog. */
  accept: readonly string[];
  /** Why a file is refused (its kind, its size); null: taken. */
  validate: (file: File) => string | null;
  /** Names the field: the way in to the file dialog. */
  label: string;
  /** What the photos should show, and what is taken. */
  hint?: ReactNode;
  disabled?: boolean | undefined;
  /** The form's own word on the field ("Cần ít nhất 1 ảnh"). */
  error?: string | undefined;
  /** Photos that are there already, as list items: the new ones stand beside them. */
  before?: ReactNode;
}

/**
 * The photos of a claim: picked from the computer, taken with the camera or dropped here, each seen large at once and
 * checked before it goes anywhere; while they go up each says how far it is, what went wrong, and can be tried again.
 * It only has what its props say: it calls no API, and the server checks every file again.
 */
export function EvidenceUploader({
  items,
  onAdd,
  onRemove,
  onRetry,
  max,
  taken = 0,
  accept,
  validate,
  label,
  hint,
  disabled,
  error,
  before,
}: EvidenceUploaderProps) {
  const id = useId();
  const input = useRef<HTMLInputElement>(null);
  const [rejected, setRejected] = useState<string | null>(null);
  const [dragging, setDragging] = useState(false);
  const count = taken + items.length;
  const takesMore = !!onAdd && count < max;
  const empty = items.length === 0 && !before;

  const add = (picked: FileList | null) => {
    if (!picked || !onAdd) return;
    let room = max - count;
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
  // The whole field takes what is dropped, not only the cell that says so.
  const drop =
    takesMore && !disabled
      ? {
          onDragOver: (event: DragEvent) => {
            event.preventDefault();
            setDragging(true);
          },
          onDragLeave: ({ currentTarget, relatedTarget }: DragEvent) => {
            if (!(relatedTarget instanceof Node && currentTarget.contains(relatedTarget))) {
              setDragging(false);
            }
          },
          onDrop: (event: DragEvent) => {
            event.preventDefault();
            setDragging(false);
            add(event.dataTransfer.files);
          },
        }
      : {};

  const field = takesMore ? (
    // The whole of it opens the file dialog, as the label of the input it holds.
    <label
      className={cn(
        "bg-bg-subtle has-[:focus-visible]:outline-ring transition-colors has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-2",
        disabled ? "opacity-50" : "hover:bg-bg-muted cursor-pointer",
        empty
          ? "flex min-h-64 w-full flex-col items-center justify-center gap-1 rounded-[var(--r-sm)] px-6 py-8 text-center"
          : cn(evidenceTile, "flex flex-col items-center justify-center gap-1 p-4 text-center"),
        dragging && "bg-bg-muted ring-ink-primary ring-2",
      )}
    >
      <ImagePlus aria-hidden="true" className="mb-2 size-8" strokeWidth={1.5} />
      {empty ? (
        // A finger has nothing to drag, and a phone in the hand takes the photo itself.
        <>
          <span className="text-support hidden font-semibold pointer-coarse:block">
            Chụp hoặc chọn ảnh
          </span>
          <span className="text-support font-semibold pointer-coarse:hidden">Kéo ảnh vào đây</span>
          <span className="text-note text-ink-secondary pointer-coarse:hidden">
            hoặc bấm để chọn từ máy
          </span>
        </>
      ) : (
        <>
          <span className="text-support font-semibold">Thêm ảnh</span>
          <span className="text-note text-ink-secondary tabular-nums">
            {count}/{max}
          </span>
        </>
      )}
      <input
        ref={input}
        type="file"
        accept={accept.join(",")}
        multiple
        disabled={disabled}
        aria-label={label}
        aria-describedby={
          cn(hint ? `${id}-hint` : null, message ? `${id}-error` : null) || undefined
        }
        aria-invalid={error ? true : undefined}
        className="sr-only"
        onChange={(event) => add(event.target.files)}
      />
    </label>
  ) : null;

  return (
    <div {...drop}>
      {empty ? (
        field
      ) : (
        <ul
          aria-label={before ? "Ảnh của yêu cầu" : "Ảnh đã chọn"}
          className="grid grid-cols-2 gap-x-3 gap-y-4 sm:grid-cols-3"
        >
          {before}
          {items.map((item) => (
            <EvidenceItemCard
              key={item.key}
              item={item}
              disabled={disabled}
              onRemove={onRemove}
              onRetry={onRetry}
            />
          ))}
          {field ? <li className="min-w-0">{field}</li> : null}
        </ul>
      )}
      {message ? (
        <p
          id={`${id}-error`}
          role="alert"
          className="text-danger-ink text-note mt-3 font-medium text-pretty"
        >
          {message}
        </p>
      ) : null}
      {hint && takesMore ? (
        <p id={`${id}-hint`} className="text-note text-ink-secondary mt-3 text-pretty">
          {hint}
        </p>
      ) : null}
    </div>
  );
}
