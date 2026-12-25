import { CATALOG_SORTS } from "./schemas";

/** "default" sends no `sort`, so the BE picks: relevance with a search text, newest without. */
export type CatalogSort = "default" | Exclude<(typeof CATALOG_SORTS)[number], "relevance">;

/**
 * What the lists can be ordered by. The default is the best match in a search, and the size within each kind of goods in
 * the whole catalogue. BE: sorting by price waits for SCRUM-428, so it is not offered.
 */
export const sortOptions = (searching: boolean): { value: CatalogSort; label: string }[] => [
  { value: "default", label: searching ? "Phù hợp nhất" : "Cỡ nhỏ đến lớn" },
  { value: "newest", label: "Mới nhất" },
  { value: "title", label: "Tên A đến Z" },
];

export const toApiSort = (sort: CatalogSort) => (sort === "default" ? undefined : sort);

export const isCatalogSort = (value: string): value is CatalogSort =>
  sortOptions(false).some((option) => option.value === value);

/**
 * The order an address asks for, whatever it says. `relevance` (an old link) is what the BE does by itself with a text,
 * and means nothing without one: the default either way.
 */
export const readSort = (raw: string | null): CatalogSort =>
  raw && isCatalogSort(raw) ? raw : "default";
