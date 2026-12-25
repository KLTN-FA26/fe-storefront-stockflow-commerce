"use client";

import { ChevronLeft, ChevronRight } from "lucide-react";

import { Button } from "@/components/ui/button";

interface ListPaginationProps {
  /** Accessible name of the nav, e.g. "Phân trang đơn hàng". */
  label: string;
  page: number;
  totalPages: number;
  hasPrevious: boolean;
  hasNext: boolean;
  busy: boolean;
  onPageChange: (page: number) => void;
}

/**
 * Prev/next driven by the BE hasPrevious/hasNext flags (never recomputed client-side). No line of its own: the rows above
 * close with theirs.
 */
export function ListPagination({
  label,
  page,
  totalPages,
  hasPrevious,
  hasNext,
  busy,
  onPageChange,
}: ListPaginationProps) {
  if (totalPages <= 1) return null;
  return (
    <nav aria-label={label} className="mt-6 flex items-center justify-between gap-3">
      <Button
        type="button"
        variant="outline"
        disabled={!hasPrevious || busy}
        onClick={() => onPageChange(page - 1)}
        aria-label="Trang trước"
      >
        <ChevronLeft aria-hidden className="mr-1 size-4" />
        Trước
      </Button>
      <p className="text-ink-secondary text-note tabular-nums" aria-live="polite">
        Trang {page} / {totalPages}
      </p>
      <Button
        type="button"
        variant="outline"
        disabled={!hasNext || busy}
        onClick={() => onPageChange(page + 1)}
        aria-label="Trang sau"
      >
        Sau
        <ChevronRight aria-hidden className="ml-1 size-4" />
      </Button>
    </nav>
  );
}
