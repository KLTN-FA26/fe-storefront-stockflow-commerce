import { keepPreviousData, queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";

import { hasErrorCode } from "@/lib/api/describe-error";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { retryTransient } from "@/lib/api/retry";

import {
  getCatalogAlternatives,
  getCatalogVariant,
  getCatalogVariantGallery,
  getCatalogVariants,
  getDesignableProducts,
  getSearchSuggestions,
  getWholeCatalog,
} from "./api";
import { DESIGNABLE_PAGE_SIZE_MAX, suggestionQueryOf } from "./schemas";
import type { CatalogListParams } from "./types";

export const catalogKeys = {
  all: ["catalog"] as const,
  suggestions: (q: string) => [...catalogKeys.all, "suggestions", q] as const,
  variantLists: () => [...catalogKeys.all, "variant-list"] as const,
  variantList: (params: CatalogListParams) => [...catalogKeys.variantLists(), params] as const,
  whole: (sort: CatalogListParams["sort"]) =>
    [...catalogKeys.variantLists(), "whole", sort ?? null] as const,
  designableSlugs: () => [...catalogKeys.all, "designable-slugs"] as const,
  variant: (slug: string) => [...catalogKeys.all, "variant", slug] as const,
  variantGallery: (slug: string) => [...catalogKeys.all, "variant-gallery", slug] as const,
  alternatives: (slug: string) => [...catalogKeys.all, "alternatives", slug] as const,
};

export const CATALOG_PAGE_SIZE = 12;

export function useCatalogVariants(params: CatalogListParams, enabled = true) {
  return useQuery({
    queryKey: catalogKeys.variantList(params),
    queryFn: ({ signal }) => getCatalogVariants(params, signal),
    enabled,
    placeholderData: keepPreviousData, // no flash between pages
    retry: retryTransient,
    ...QUERY_TIMES.list,
  });
}

/** The whole catalogue at once: it is short enough to be shown by its kinds, with nothing to page through. */
export function useWholeCatalog(sort: CatalogListParams["sort"], enabled = true) {
  return useQuery({
    queryKey: catalogKeys.whole(sort),
    queryFn: ({ signal }) => getWholeCatalog(sort, signal),
    enabled,
    placeholderData: keepPreviousData, // no flash when the order changes
    retry: retryTransient,
    ...QUERY_TIMES.list,
  });
}

/**
 * Whether a design can start on a variant. A card does not say it, the list of the designable goods does: undefined until
 * it is read. A list longer than one page, or one that could not be read, answers yes to all: the design tool then says
 * no by itself.
 */
export function useMayDesign(enabled = true): (slug: string) => boolean | undefined {
  const { data, isError } = useQuery({
    queryKey: catalogKeys.designableSlugs(),
    queryFn: async ({ signal }) => {
      const page = await getDesignableProducts({ page: 1, size: DESIGNABLE_PAGE_SIZE_MAX }, signal);
      return page.hasNext
        ? null
        : page.items.flatMap(({ variants }) => variants.map(({ slug }) => slug));
    },
    enabled,
    retry: retryTransient,
    ...QUERY_TIMES.list,
  });
  // The list as last read holds, even when reading it again fails.
  return (slug) => data?.includes(slug) ?? (data === null || isError ? true : undefined);
}

const variantQuery = (slug: string) =>
  queryOptions({
    queryKey: catalogKeys.variant(slug),
    queryFn: ({ signal }) => getCatalogVariant(slug, signal),
    retry: retryTransient,
    ...QUERY_TIMES.detail,
  });

export const useCatalogVariant = (slug: string, enabled = true) =>
  useQuery({ ...variantQuery(slug), enabled });

/** Reads a variant before it is asked for, so that what is said of it is there when it is picked. */
export function usePrepareVariant(): (slug: string) => void {
  const client = useQueryClient();
  return (slug) => void client.prefetchQuery(variantQuery(slug));
}

export function useCatalogVariantGallery(slug: string, enabled = true) {
  return useQuery({
    queryKey: catalogKeys.variantGallery(slug),
    queryFn: ({ signal }) => getCatalogVariantGallery(slug, signal),
    enabled,
    retry: retryTransient,
    ...QUERY_TIMES.detail,
  });
}

export function useCatalogAlternatives(slug: string, enabled = true) {
  return useQuery({
    queryKey: catalogKeys.alternatives(slug),
    queryFn: ({ signal }) => getCatalogAlternatives(slug, signal),
    enabled,
    retry: retryTransient,
    ...QUERY_TIMES.detail,
  });
}

/**
 * The BE's suggestion budget is 30 calls per 10 s, refilled 3 per second; its 429 says
 * `Retry-After: 1`. One retry after that second catches up with the last text typed.
 */
export const SUGGESTION_RETRY_AFTER_MS = 1_000;

/**
 * Search-box completions; nothing is asked that the BE would answer with 400 (see suggestionQueryOf).
 * Only a 429 RATE_LIMITED is asked again, once; the box keeps the last completions meanwhile and
 * if that fails too (SCRUM-469).
 */
export function useSearchSuggestions(q: string, enabled = true) {
  const text = suggestionQueryOf(q);
  return useQuery({
    queryKey: catalogKeys.suggestions(text ?? ""),
    queryFn: ({ signal }) => getSearchSuggestions(text ?? "", signal),
    enabled: enabled && text !== undefined,
    placeholderData: keepPreviousData, // no flicker while the next text is asked
    retry: (failures, error) => failures < 1 && hasErrorCode(error, "RATE_LIMITED"),
    retryDelay: SUGGESTION_RETRY_AFTER_MS,
    staleTime: 60_000,
  });
}
