"use client";

import { ArrowDown, ArrowUp, Ellipsis, Eye, EyeOff, Lock, LockOpen } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import type { LayerRow } from "./layer-rows";

/** A menu row, as on the design cards: 40px tall, with the neutral highlight. */
const ITEM = "focus:bg-bg-muted focus:text-ink-primary min-h-10 px-2.5";

/**
 * What can be done to one layer (an element, or a group of texts), behind its "⋯": "Ẩn"/"Hiện", "Khóa"/"Mở khóa", "Đưa lên" and "Đưa xuống" (the
 * keyboard way to reorder). The button is named after the layer.
 */
export function LayerMenu({
  row,
  disabled,
  onToggle,
  onMove,
}: {
  /** The selected layer's button is the list's one tab stop. */
  row: LayerRow;
  disabled: boolean;
  onToggle: (key: "hidden" | "locked") => void;
  onMove: (by: 1 | -1) => void;
}) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button
          type="button"
          variant="ghost"
          size="icon"
          aria-label={`Thao tác với ${row.label}`}
          tabIndex={row.selected ? 0 : -1}
          disabled={disabled}
          className="size-11 rounded-[var(--r-md)]"
        >
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        <DropdownMenuItem className={ITEM} onSelect={() => onToggle("hidden")}>
          {row.hidden ? <Eye aria-hidden /> : <EyeOff aria-hidden />}
          {row.hidden ? "Hiện" : "Ẩn"}
        </DropdownMenuItem>
        <DropdownMenuItem className={ITEM} onSelect={() => onToggle("locked")}>
          {row.locked ? <LockOpen aria-hidden /> : <Lock aria-hidden />}
          {row.locked ? "Mở khóa" : "Khóa"}
        </DropdownMenuItem>
        <DropdownMenuItem className={ITEM} disabled={row.top} onSelect={() => onMove(1)}>
          <ArrowUp aria-hidden />
          Đưa lên
        </DropdownMenuItem>
        <DropdownMenuItem className={ITEM} disabled={row.bottom} onSelect={() => onMove(-1)}>
          <ArrowDown aria-hidden />
          Đưa xuống
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
