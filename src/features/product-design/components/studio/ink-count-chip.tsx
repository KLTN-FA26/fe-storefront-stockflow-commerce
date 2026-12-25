"use client";

import { Palette } from "lucide-react";
import { useState } from "react";

import { Button } from "@/components/ui/button";
import { cn } from "@/lib/cn";

import { INK_LABELS as L } from "../../ink-labels";
import { InkListDialog } from "./ink-list-dialog";
import { useInkList } from "./use-ink-list";

/**
 * The colour count in the studio header (SF-3): "2/3 màu" against the chosen print method, tinted when past it; it opens
 * the ink list ("Mực in"). Nothing on a v1 document (no print method chosen).
 */
export function InkCountChip() {
  const list = useInkList();
  const [open, setOpen] = useState(false);
  if (!list.print) return null;
  return (
    <>
      <Button
        type="button"
        variant="ghost"
        aria-label={L.chipLabel}
        onClick={() => setOpen(true)}
        className={cn("min-h-11 rounded-[var(--r-md)] px-3", list.over && "text-danger-ink")}
      >
        <Palette aria-hidden className="size-4" />
        <span className="ml-1.5">
          {list.count ? L.chip(list.count.colours, list.count.limit) : `${list.inks.length} màu`}
        </span>
      </Button>
      <InkListDialog open={open} onOpenChange={setOpen} list={list} />
    </>
  );
}
