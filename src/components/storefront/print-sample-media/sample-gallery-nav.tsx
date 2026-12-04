"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";

import { Button } from "@/components/ui/button";

const NAV = "min-h-11 rounded-[var(--r-md)]";

/** The gallery's foot: previous and next, as large targets for a thumb (the arrow keys do the same). */
export function SampleGalleryNav({
  onPrevious,
  onNext,
}: {
  onPrevious: () => void;
  onNext: () => void;
}) {
  return (
    <footer className="border-border-default flex items-center justify-between gap-2 border-t px-4 py-2">
      <Button type="button" variant="outline" className={NAV} onClick={onPrevious}>
        <ChevronLeft aria-hidden />
        {L.gallery.previous}
      </Button>
      <Button type="button" variant="outline" className={NAV} onClick={onNext}>
        {L.gallery.next}
        <ChevronRight aria-hidden />
      </Button>
    </footer>
  );
}
