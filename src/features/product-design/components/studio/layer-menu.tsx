"use client";

import { ArrowDown, ArrowUp, Ellipsis, Eye, EyeOff, Lock, LockOpen } from "lucide-react";

import { Button } from "@/components/ui/button";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";

import type { DesignElement } from "../../engine";

/** A menu row, as on the design cards: 40px tall, with the neutral highlight. */
const ITEM = "focus:bg-bg-muted focus:text-ink-primary min-h-10 px-2.5";

/**
 * What can be done to one layer, behind its "⋯": "Ẩn"/"Hiện", "Khóa"/"Mở khóa", "Đưa lên" and "Đưa xuống" (the
 * keyboard way to reorder). The button is named after the layer.
 */
export function LayerMenu({
  element,
  label,
  tabbable,
  disabled,
  atTop,
  atBottom,
  onToggle,
  onMove,
}: {
  element: DesignElement;
  label: string;
  /** The selected layer's button is the list's one tab stop. */
  tabbable: boolean;
  disabled: boolean;
  atTop: boolean;
  atBottom: boolean;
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
          aria-label={`Thao tác với ${label}`}
          tabIndex={tabbable ? 0 : -1}
          disabled={disabled}
          className="size-11 rounded-[var(--r-md)]"
        >
          <Ellipsis aria-hidden />
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="min-w-40">
        <DropdownMenuItem className={ITEM} onSelect={() => onToggle("hidden")}>
          {element.hidden ? <Eye aria-hidden /> : <EyeOff aria-hidden />}
          {element.hidden ? "Hiện" : "Ẩn"}
        </DropdownMenuItem>
        <DropdownMenuItem className={ITEM} onSelect={() => onToggle("locked")}>
          {element.locked ? <LockOpen aria-hidden /> : <Lock aria-hidden />}
          {element.locked ? "Mở khóa" : "Khóa"}
        </DropdownMenuItem>
        <DropdownMenuItem className={ITEM} disabled={atTop} onSelect={() => onMove(1)}>
          <ArrowUp aria-hidden />
          Đưa lên
        </DropdownMenuItem>
        <DropdownMenuItem className={ITEM} disabled={atBottom} onSelect={() => onMove(-1)}>
          <ArrowDown aria-hidden />
          Đưa xuống
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
