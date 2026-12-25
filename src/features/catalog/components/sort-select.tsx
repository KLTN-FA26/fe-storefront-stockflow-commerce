"use client";

import { SelectOption } from "@/components/shared/TitledSelect";
import { Select, SelectContent, SelectTrigger, SelectValue } from "@/components/ui/select";

import { isCatalogSort, SORT_OPTIONS } from "../sorts";

import type { CatalogSort } from "../sorts";

/** The order of what a search found, on its cover: words like those beside it, not a field of a form. */
export function SortSelect({
  sort,
  onChange,
}: {
  sort: CatalogSort;
  onChange: (sort: CatalogSort) => void;
}) {
  return (
    <Select value={sort} onValueChange={(value) => isCatalogSort(value) && onChange(value)}>
      <SelectTrigger
        // Its own slot: the desk gives every field of a form a field's box (desk.css).
        data-slot="sort-trigger"
        aria-label="Sắp xếp theo"
        className="text-ink-primary [&>svg]:text-ink-primary cursor-pointer gap-2 rounded-[var(--r-sm)] border-0 bg-transparent px-0 shadow-none data-[size=default]:h-12 dark:bg-transparent dark:hover:bg-transparent"
      >
        <span aria-hidden="true" className="text-support text-ink-secondary">
          Sắp xếp
        </span>
        <span className="text-support font-medium">
          <SelectValue />
        </span>
      </SelectTrigger>
      <SelectContent position="popper" align="end">
        {SORT_OPTIONS.map((option) => (
          <SelectOption key={option.value} value={option.value}>
            {option.label}
          </SelectOption>
        ))}
      </SelectContent>
    </Select>
  );
}
