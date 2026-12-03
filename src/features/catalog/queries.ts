import { keepPreviousData, useQuery } from "@tanstack/react-query";

import { hasErrorCode } from "@/lib/api/describe-error";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { retryTransient } from "@/lib/api/retry";

import {
  getCatalogAlternatives,
  getCatalogVariant,
  getCatalogVariantGallery,
  getCatalogVariants,
  getSearchSuggestions,
} from "./api";
import { suggestionQueryOf } from "./schemas";
import type { CatalogListParams } from "./types";

export const catalogKeys = {
  all: ["catalog"] as const,
  suggestions: (q: string) => [...catalogKeys.all, "suggestions", q] as const,
  variantLists: () => [...catalogKeys.all, "variant-list"] as const,
  variantList: (params: CatalogListParams) => [...catalogKeys.variantLists(), params] as const,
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

export function useCatalogVariant(slug: string, enabled = true) {
  return useQuery({
    queryKey: catalogKeys.variant(slug),
    queryFn: ({ signal }) => getCatalogVariant(slug, signal),
    enabled,
    retry: retryTransient,
    ...QUERY_TIMES.detail,
  });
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
