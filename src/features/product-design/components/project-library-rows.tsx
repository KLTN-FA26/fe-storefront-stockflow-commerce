"use client";

import { Trash2 } from "lucide-react";
import Image from "next/image";

import { Button } from "@/components/ui/button";

import { fontLabelOf } from "../library-labels";
import type { Gate } from "../project-rules";
import type { LibraryImage, LibraryText } from "../types";

function RemoveButton({
  label,
  gate,
  onClick,
}: {
  label: string;
  gate: Gate;
  onClick: () => void;
}) {
  return (
    <Button
      type="button"
      variant="ghost"
      size="icon"
      aria-label={label}
      title={gate.allowed ? label : gate.reason}
      disabled={!gate.allowed}
      onClick={onClick}
      className="text-ink-secondary hover:text-danger-ink size-11 shrink-0"
    >
      <Trash2 aria-hidden className="size-4.5" />
    </Button>
  );
}

/** One library image on the project page: the picture itself on its ground, its name and "Xóa". */
export function ImageTile({
  item,
  gate,
  onRemove,
}: {
  item: LibraryImage;
  gate: Gate;
  onRemove: () => void;
}) {
  const src = item.previewUrl;
  return (
    <li>
      <div className="bg-bg-subtle relative aspect-square overflow-hidden rounded-[var(--r-sm)]">
        {src ? (
          <Image
            src={src}
            alt=""
            fill
            unoptimized
            sizes="(min-width: 640px) 25vw, 50vw"
            className="object-contain p-5"
          />
        ) : (
          <span className="text-ink-secondary text-note absolute inset-0 flex items-center justify-center p-3 text-center">
            Không xem trước được
          </span>
        )}
      </div>
      <div className="flex items-center gap-1">
        <span className="text-note min-w-0 flex-1 truncate" title={item.name}>
          {item.name}
        </span>
        <RemoveButton label={`Xóa ảnh ${item.name}`} gate={gate} onClick={onRemove} />
      </div>
    </li>
  );
}

/**
 * One saved text style on the project page (Q2): the text in the default font, then "font · size"
 * and a swatch of its colour; the design tool draws it in its own font.
 */
export function TextRow({
  item,
  gate,
  onRemove,
}: {
  item: LibraryText;
  gate: Gate;
  onRemove: () => void;
}) {
  const { style } = item;
  return (
    <li className="flex items-center gap-5 py-2">
      <span
        role="img"
        aria-label={`Màu ${style.color}`}
        className="border-border-strong size-9 shrink-0 rounded-full border"
        style={{ backgroundColor: style.color }}
      />
      <div className="min-w-0 flex-1">
        <p className="text-support line-clamp-2 font-semibold break-words">{item.text}</p>
        <p className="text-note text-ink-secondary tabular-nums">
          {`${fontLabelOf(style.fontCode)} · ${style.sizePt} pt`}
        </p>
      </div>
      <RemoveButton label={`Xóa mẫu chữ ${item.name}`} gate={gate} onClick={onRemove} />
    </li>
  );
}
