"use client";

import { ImagePlus, Shapes, Type, type LucideIcon } from "lucide-react";

import { Button } from "@/components/ui/button";
import { Popover, PopoverAnchor, PopoverContent, PopoverTitle } from "@/components/ui/popover";

import type { AddKind } from "./use-place-here";

const CHOICES: readonly { kind: AddKind; label: string; icon: LucideIcon }[] = [
  { kind: "text", label: "Chữ", icon: Type },
  { kind: "image", label: "Ảnh", icon: ImagePlus },
  { kind: "shape", label: "Hình", icon: Shapes },
];

/**
 * What the customer can put where they pressed on the 3D product, beside the pointer (`at`, in the view's own px);
 * `face` names the side of the product. Closed without a choice (Esc, a press elsewhere) it is `onDismiss`.
 */
export function AddMenu({
  at,
  face,
  onPick,
  onDismiss,
  onClosed,
}: {
  at: { x: number; y: number } | null;
  face: string;
  onPick: (kind: AddKind) => void;
  onDismiss: () => void;
  /** The menu is off the page: the focus that was in it needs another place, unless something took it. */
  onClosed: () => void;
}) {
  const title = `Thêm vào ${face}`;
  return (
    <Popover open={at !== null} onOpenChange={(open) => (open ? undefined : onDismiss())}>
      <PopoverAnchor asChild>
        <span
          aria-hidden
          className="pointer-events-none absolute size-0"
          style={at ? { left: at.x, top: at.y } : undefined}
        />
      </PopoverAnchor>
      <PopoverContent
        aria-label={title}
        side="right"
        align="center"
        sideOffset={20}
        className="bg-bg-surface w-auto gap-1 rounded-[var(--r-lg)] p-2"
        onCloseAutoFocus={(event) => {
          event.preventDefault();
          onClosed();
        }}
      >
        <PopoverTitle className="text-ink-secondary px-2 text-xs font-medium">{title}</PopoverTitle>
        <div className="flex gap-1">
          {CHOICES.map(({ kind, label, icon: Icon }) => (
            <Button
              key={kind}
              type="button"
              variant="ghost"
              className="text-ink-primary h-14 min-w-16 flex-col gap-1 rounded-[var(--r-md)] px-3 text-sm font-medium"
              onClick={() => onPick(kind)}
            >
              <Icon aria-hidden className="size-5" />
              {label}
            </Button>
          ))}
        </div>
      </PopoverContent>
    </Popover>
  );
}
