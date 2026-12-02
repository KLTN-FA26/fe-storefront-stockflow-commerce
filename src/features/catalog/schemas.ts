import { z } from "zod";

import { pageResponseSchema } from "@/lib/api/page-response";
import { beId } from "@/lib/validation/primitives";

// Jackson runs with `default-property-inclusion: non_null`: a nullable field is absent from the
// JSON, not null, so every optional field is `.nullish()`.
// Ids are beId() (any 8-4-4-4-12 hex): the dev catalogue has ids without RFC version/variant bits.

/**
 * `kind` is sent by the BE on the card and the product detail (BE PR #200; product.products.kind).
 * It stays optional so an older BE keeps working: a missing value reads as "not known to be
 * customizable". A kind the FE does not know yet (a new BE value) reads the same way instead of
 * failing the catalogue page or the PDP.
 */
export const productKindSchema = z.enum(["STANDARD", "CUSTOMIZABLE"]);
const productKindField = productKindSchema.optional().catch(undefined);

/** A variant on a list row: its SKU and name (never a price - the portal shows none - nor stock: /availability). */
export const catalogCardSkuDtoSchema = z.object({
  sku: z.string().min(1),
  name: z.string().nullish(),
});

/**
 * One row of GET /catalog/products (CatalogCardResponse): never a price or stock. `primaryImageUrl`
 * and `skus` were added to the row so a card needs no detail and gallery call of its own; a BE
 * without them sends neither, so both stay optional and the list falls back to those calls.
 * `skus` present (even empty) means the BE answered the new row; `primaryImageUrl` is then absent
 * only for a product with no approved image.
 */
export const catalogCardDtoSchema = z.object({
  productId: beId(),
  slug: z.string().min(1),
  title: z.string().min(1),
  kind: productKindField,
  seoTitle: z.string().nullish(),
  primaryImageUrl: z.string().min(1).nullish(),
  skus: z.array(catalogCardSkuDtoSchema).nullish(),
});
export const catalogPageDtoSchema = pageResponseSchema(catalogCardDtoSchema);

/** One axis value of a variant, e.g. axis "Dung tích" = "12oz" (BE CatalogProductResponse.Option). */
export const catalogVariantOptionDtoSchema = z.object({
  axisCode: z.string().min(1),
  axisName: z.string().min(1),
  valueCode: z.string().min(1),
  label: z.string().min(1),
});

/**
 * A variant (quy cách) of the product page (BE CatalogProductResponse.VariantResponse). No price on the portal and no
 * stock (kltn-docs 13 BR-04, BR-11): a variant has none - only a customer's own SKU has an indicator; an older BE's
 * `availability` field is dropped by the parse. Since BE #493 (ADR-0013) it also carries its id, name, axis values and description - all optional so
 * an older BE keeps working.
 */
export const catalogVariantDtoSchema = z.object({
  sku: z.string().min(1),
  variantId: beId().nullish(),
  name: z.string().nullish(),
  /** The variant's own description, else the product's: HTML the BE cleaned to its allow-list. */
  descriptionHtml: z.string().nullish(),
  /** Whether `descriptionHtml` is the variant's own rather than the product's. */
  ownDescription: z.boolean().nullish(),
  options: z.array(catalogVariantOptionDtoSchema).nullish(),
});

export const catalogBrandDtoSchema = z.object({
  id: beId(),
  name: z.string().min(1),
  slug: z.string().nullish(),
  logoUrl: z.string().nullish(),
});

export const catalogCategoryDtoSchema = z.object({
  id: beId(),
  name: z.string().min(1),
  slug: z.string().nullish(),
});

/**
 * A descriptive attribute of the product (BE CatalogProductResponse.Attribute): its value as its data type holds it -
 * `values` (labels) for a choice, else `text`, `number` (in `unit`) or `bool`.
 */
export const catalogAttributeDtoSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  dataType: z.string().nullish(),
  unit: z.string().nullish(),
  values: z.array(z.string()).nullish(),
  text: z.string().nullish(),
  number: z.number().nullish(),
  bool: z.boolean().nullish(),
});

/**
 * GET /catalog/products/{slug} (CatalogProductResponse). `description` is HTML since BE #493 (Tiptap, cleaned by the BE
 * to an allow-list - ADR-0013); render it through `RichTextView`, never as text. `brand`, `category` and `attributes`
 * came with it, optional for an older BE.
 */
export const catalogProductDtoSchema = z.object({
  productId: beId(),
  slug: z.string().min(1),
  title: z.string().min(1),
  kind: productKindField,
  description: z.string().nullish(),
  seoTitle: z.string().nullish(),
  seoDescription: z.string().nullish(),
  brand: catalogBrandDtoSchema.nullish(),
  category: catalogCategoryDtoSchema.nullish(),
  attributes: z.array(catalogAttributeDtoSchema).nullish(),
  variants: z.array(catalogVariantDtoSchema),
  galleryUrl: z.string().nullish(),
});

/* ── The storefront by variant (kltn-docs 13 chốt lại 2026-12-02, BR-19): a card and a page are one variant ── */

/** One card of GET /catalog/variants (CatalogVariantCardResponse): never a price or stock (13 BR-04, BR-11). */
export const catalogVariantCardDtoSchema = z.object({
  variantId: beId(),
  productId: beId(),
  sku: z.string().min(1),
  slug: z.string().min(1),
  /** "Product · variant". */
  title: z.string().min(1),
  seoTitle: z.string().nullish(),
  primaryImageUrl: z.string().min(1).nullish(),
});
export const catalogVariantCardPageDtoSchema = pageResponseSchema(catalogVariantCardDtoSchema);
/** GET /catalog/variants/{slug}/alternatives (13 Q8): the other variants of the product still on the storefront. */
export const catalogAlternativesDtoSchema = z.array(catalogVariantCardDtoSchema);

/** Another variant of the same product on the storefront, this one included (CatalogVariantResponse.Sibling). */
export const catalogSiblingDtoSchema = z.object({
  variantId: beId(),
  sku: z.string().min(1),
  slug: z.string().min(1),
  name: z.string().nullish(),
  options: z.array(catalogVariantOptionDtoSchema).nullish(),
});

/**
 * GET /catalog/variants/{slug} (CatalogVariantResponse): the variant, the facts of its product and its siblings. A
 * slug not on the storefront answers 404 NOT_FOUND (13 Q8). `descriptionHtml` is the variant's own, else its
 * product's: render it through `RichTextView`.
 */
export const catalogVariantDetailDtoSchema = z.object({
  variantId: beId(),
  productId: beId(),
  sku: z.string().min(1),
  slug: z.string().min(1),
  title: z.string().min(1),
  productName: z.string().min(1),
  descriptionHtml: z.string().nullish(),
  ownDescription: z.boolean().nullish(),
  seoTitle: z.string().nullish(),
  seoDescription: z.string().nullish(),
  options: z.array(catalogVariantOptionDtoSchema).nullish(),
  brand: catalogBrandDtoSchema.nullish(),
  category: catalogCategoryDtoSchema.nullish(),
  attributes: z.array(catalogAttributeDtoSchema).nullish(),
  siblings: z.array(catalogSiblingDtoSchema),
  galleryUrl: z.string().nullish(),
  kind: productKindField,
});

/**
 * One group of GET /catalog/designable-products (DesignableProductResponse; kltn-docs 13 §4.5, 12 §4.7, Q11): a
 * product with the variants a design may start on - marked for the storefront, with an active template. The BE
 * groups and filters; the storefront only shows it.
 */
export const designableProductDtoSchema = z.object({
  productId: beId(),
  productName: z.string().min(1),
  imageUrl: z.string().min(1).nullish(),
  variants: z.array(
    z.object({
      variantId: beId(),
      sku: z.string().min(1),
      slug: z.string().min(1),
      name: z.string().nullish(),
      imageUrl: z.string().min(1).nullish(),
      templateCode: z.string().nullish(),
    }),
  ),
});
export const designableProductPageDtoSchema = pageResponseSchema(designableProductDtoSchema);
/** BE DesignableProductsController: at most this many products per page. */
export const DESIGNABLE_PAGE_SIZE_MAX = 50;

export const galleryImageDtoSchema = z.object({
  id: beId(),
  variantId: beId().nullish(),
  sku: z.string().nullish(),
  // Public canonical media URL (absolute), not a private storage key.
  url: z.string().min(1),
  altText: z.string().nullish(),
  sortOrder: z.number().int(),
  primary: z.boolean(),
});

/** GET /catalog/products/{slug}/gallery (CatalogGalleryResponse). */
export const catalogGalleryDtoSchema = z.object({ images: z.array(galleryImageDtoSchema) });

/**
 * GET /catalog/search/suggestions (SearchSuggestionResponse). `sku` is the SKU the text matched,
 * else the listing's first published one; with none published it is null, so absent (non_null).
 */
export const searchSuggestionDtoSchema = z.object({
  title: z.string().min(1),
  slug: z.string().min(1),
  sku: z.string().min(1).nullish(),
});
export const searchSuggestionsDtoSchema = z.array(searchSuggestionDtoSchema);

// ── Inputs: what the BE refuses is refused before it is sent ──

export const CATALOG_SORTS = ["relevance", "newest", "title"] as const;
export const CATALOG_QUERY_MAX = 100; // BE: longer text is 400 VALIDATION_FAILED
export const CATALOG_PAGE_SIZE_MAX = 200; // BE Pages.MAX_PAGE_SIZE
export const SUGGESTION_MIN_LENGTH = 2; // BE CatalogSearchService.MIN_SUGGEST_LENGTH
export const SUGGESTION_LIMIT_MAX = 10;
export const SUGGESTION_LIMIT = 5; // SCRUM-469: the header box shows 5 completions
// BE stockflow.catalog.search.ranking-window: list and search rank and page only this many, so a
// total equal to it means "at least". ASSUMPTION: the BE keeps its default (500, SCRUM-170).
export const CATALOG_RESULT_WINDOW = 500;

/** The BE counts code points (`codePointCount`), not UTF-16 units: an emoji or a decomposed accent is not two. */
export const codePointLength = (text: string) => [...text].length;

/**
 * BE SearchQueryNormalizer: accents folded, every character that is not a letter or digit a word
 * break. What is left must be at least 2 characters for a suggestion, or the BE answers 400
 * VALIDATION_FAILED; punctuation only is "nothing to search" there.
 */
export function normalizeSearchText(raw: string): string {
  return raw
    .normalize("NFD")
    .replace(/\p{M}+/gu, "")
    .replace(/đ/g, "d") // no decomposition: the BE maps it by hand too
    .replace(/Đ/g, "D")
    .replace(/[^\p{L}\p{N}]+/gu, " ")
    .trim();
}

/** The text to ask suggestions for, or undefined when the BE would refuse it (too short or too long). */
export function suggestionQueryOf(raw: string): string | undefined {
  const text = raw.trim();
  if (codePointLength(text) > CATALOG_QUERY_MAX) return undefined;
  return codePointLength(normalizeSearchText(text)) >= SUGGESTION_MIN_LENGTH ? text : undefined;
}

export const catalogListInputSchema = z.object({
  q: z
    .string()
    .trim()
    .refine((q) => codePointLength(q) <= CATALOG_QUERY_MAX)
    .optional()
    .transform((q) => (q ? q : undefined)),
  sort: z.enum(CATALOG_SORTS).optional(),
  page: z.number().int().nonnegative(),
  size: z.number().int().min(1).max(CATALOG_PAGE_SIZE_MAX),
});

export const suggestionInputSchema = z.object({
  q: z
    .string()
    .trim()
    .refine((q) => suggestionQueryOf(q) !== undefined),
  limit: z.number().int().min(1).max(SUGGESTION_LIMIT_MAX).optional(),
});
