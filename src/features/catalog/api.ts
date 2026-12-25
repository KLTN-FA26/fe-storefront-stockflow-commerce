import { api } from "@/lib/api/client";

import {
  CATALOG_PAGE_SIZE_MAX,
  SUGGESTION_LIMIT,
  catalogAlternativesDtoSchema,
  catalogGalleryDtoSchema,
  catalogListInputSchema,
  catalogVariantCardPageDtoSchema,
  catalogVariantDetailDtoSchema,
  designableProductPageDtoSchema,
  searchSuggestionsDtoSchema,
  suggestionInputSchema,
} from "./schemas";
import type {
  CatalogGallery,
  CatalogListParams,
  CatalogPage,
  CatalogVariantCard,
  CatalogVariantDetail,
  DesignableProductDto,
  SearchSuggestion,
} from "./types";

// BE catalog controllers: /api/v1/catalog/** — the /v1 prefix lives in API_URL. The storefront reads by variant
// (kltn-docs 13 chốt lại 2026-12-02); the product reads are gone. Every one needs a
// signed-in caller (no anonymous catalog since 2026-10-06). Stock and prices: lib/catalog.

const withSignal = (signal?: AbortSignal) => (signal ? { signal } : {});

/* ── The storefront by variant (kltn-docs 13 chốt lại 2026-12-02, BR-19) ── */

const variantPath = (slug: string) => `/catalog/variants/${encodeURIComponent(slug)}`;

/** GET /catalog/variants — one card per variant on the storefront, searched when `q` is given. */
export async function getCatalogVariants(
  params: CatalogListParams,
  signal?: AbortSignal,
): Promise<CatalogPage<CatalogVariantCard>> {
  const input = catalogListInputSchema.parse({
    q: params.q,
    sort: params.sort,
    page: Math.max(params.page, 1) - 1, // the BE is 0-based
    size: params.size,
  });
  const { data } = await api.get<unknown>("/catalog/variants", {
    params: input,
    ...withSignal(signal),
  });
  const page = catalogVariantCardPageDtoSchema.parse(data);
  return { ...page, page: page.page + 1 };
}

/**
 * Every variant of the storefront, by pages as large as the BE gives. It counts no further than its window
 * (`CATALOG_RESULT_WINDOW`), so three reads are the most there can be.
 */
export async function getWholeCatalog(
  sort: CatalogListParams["sort"],
  signal?: AbortSignal,
): Promise<{ items: CatalogVariantCard[]; totalElements: number }> {
  const read = (page: number) =>
    getCatalogVariants({ sort, page, size: CATALOG_PAGE_SIZE_MAX }, signal);
  const first = await read(1);
  const rest = await Promise.all(
    Array.from({ length: Math.max(first.totalPages - 1, 0) }, (_, index) => read(index + 2)),
  );
  // A variant that moved from one page to the next between two reads is listed once.
  const bySlug = new Map(
    [first, ...rest].flatMap(({ items }) => items).map((card) => [card.slug, card]),
  );
  return { items: [...bySlug.values()], totalElements: first.totalElements };
}

/** GET /catalog/variants/{slug} — a variant not on the storefront answers 404 NOT_FOUND (13 Q8). */
export async function getCatalogVariant(
  slug: string,
  signal?: AbortSignal,
): Promise<CatalogVariantDetail> {
  const { data } = await api.get<unknown>(variantPath(slug), withSignal(signal));
  return catalogVariantDetailDtoSchema.parse(data);
}

/** GET /catalog/variants/{slug}/gallery — the variant's own images, else its product's. */
export async function getCatalogVariantGallery(
  slug: string,
  signal?: AbortSignal,
): Promise<CatalogGallery> {
  const { data } = await api.get<unknown>(`${variantPath(slug)}/gallery`, withSignal(signal));
  return catalogGalleryDtoSchema.parse(data);
}

/** GET /catalog/variants/{slug}/alternatives — what to offer on the "no longer available" page; never 404 (13 Q8). */
export async function getCatalogAlternatives(
  slug: string,
  signal?: AbortSignal,
): Promise<CatalogVariantCard[]> {
  const { data } = await api.get<unknown>(`${variantPath(slug)}/alternatives`, withSignal(signal));
  return catalogAlternativesDtoSchema.parse(data);
}

/**
 * GET /catalog/designable-products — products with the variants a design may start on, paged by product (Q11).
 * `productId` asks for one product's group (the clone dialog's); `q` searches titles and SKUs.
 */
export async function getDesignableProducts(
  params: { q?: string | undefined; productId?: string | undefined; page: number; size: number },
  signal?: AbortSignal,
): Promise<CatalogPage<DesignableProductDto>> {
  const q = params.q?.trim();
  const { data } = await api.get<unknown>("/catalog/designable-products", {
    params: {
      ...(q ? { q } : {}),
      ...(params.productId ? { productId: params.productId } : {}),
      page: Math.max(params.page, 1) - 1, // the BE is 0-based
      size: params.size,
    },
    ...withSignal(signal),
  });
  const page = designableProductPageDtoSchema.parse(data);
  return { ...page, page: page.page + 1 };
}

/**
 * Search-box completions: the first variants the search finds (GET /catalog/variants, relevance), so a completion
 * opens a variant's page. The text is checked as the old suggestion endpoint did (at least 2 letters or digits).
 */
export async function getSearchSuggestions(
  q: string,
  signal?: AbortSignal,
): Promise<SearchSuggestion[]> {
  const params = suggestionInputSchema.parse({ q, limit: SUGGESTION_LIMIT });
  const { data } = await api.get<unknown>("/catalog/variants", {
    params: { q: params.q, sort: "relevance", page: 0, size: params.limit },
    ...withSignal(signal),
  });
  return searchSuggestionsDtoSchema.parse(
    catalogVariantCardPageDtoSchema
      .parse(data)
      .items.map(({ title, slug, sku, primaryImageUrl }) => ({
        title,
        slug,
        sku,
        imageUrl: primaryImageUrl,
      })),
  );
}
