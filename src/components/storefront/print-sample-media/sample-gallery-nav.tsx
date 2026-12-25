"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { cn } from "@/lib/cn";

const side =
  "bg-bg-surface border-border-strong hover:bg-bg-subtle absolute top-1/2 grid size-12 -translate-y-1/2 cursor-pointer place-items-center rounded-[var(--r-sm)] border transition-colors";

/** Previous and next at the two sides of the photo, large enough for a thumb (the arrow keys do the same). */
export function SampleGalleryNav({
  onPrevious,
  onNext,
}: {
  onPrevious: () => void;
  onNext: () => void;
}) {
  return (
    <>
      <button
        type="button"
        aria-label={L.gallery.previous}
        className={cn(side, "left-3 sm:left-6")}
        onClick={onPrevious}
      >
        <ChevronLeft aria-hidden="true" className="size-6" />
      </button>
      <button
        type="button"
        aria-label={L.gallery.next}
        className={cn(side, "right-3 sm:right-6")}
        onClick={onNext}
      >
        <ChevronRight aria-hidden="true" className="size-6" />
      </button>
    </>
  );
}
