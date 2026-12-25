"use client";

import { SelectOption } from "@/components/shared/TitledSelect";
import { Select, SelectContent, SelectTrigger, SelectValue } from "@/components/ui/select";

import { isCatalogSort, sortOptions } from "../sorts";

import type { CatalogSort } from "../sorts";

/** The order of the goods, on the foot of the cover beside their kinds: words like theirs, not a field of a form. */
export function SortSelect({
  sort,
  searching,
  onChange,
}: {
  sort: CatalogSort;
  /** "Liên quan nhất" means something only beside a text searched. */
  searching: boolean;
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
        {sortOptions(searching).map((option) => (
          <SelectOption key={option.value} value={option.value}>
            {option.label}
          </SelectOption>
        ))}
      </SelectContent>
    </Select>
  );
}
