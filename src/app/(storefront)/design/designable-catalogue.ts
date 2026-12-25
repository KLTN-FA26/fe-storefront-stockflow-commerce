import { keepPreviousData, useInfiniteQuery } from "@tanstack/react-query";

import { catalogKeys } from "@/features/catalog";
import { getDesignableProducts } from "@/features/catalog/api";
import { CATALOG_QUERY_MAX, DESIGNABLE_PAGE_SIZE_MAX } from "@/features/catalog/schemas";
import type { DesignableProductDto } from "@/features/catalog/types";
import type { DesignableProduct } from "@/features/product-design";
import { QUERY_TIMES } from "@/lib/api/query-client";
import { retryTransient } from "@/lib/api/retry";
import { bySize, goodsSize } from "@/lib/catalog/goods-words";

/** Products read per page; "Xem thêm" reads the next (the BE's most). */
export const DESIGNABLE_PAGE_SIZE = DESIGNABLE_PAGE_SIZE_MAX;

/**
 * The dialog's search text as the catalogue takes it: trimmed and cut to the BE's 100 code points
 * (it counts code points), so a long paste searches its start instead of failing with 400.
 */
export const designableSearchText = (raw: string) =>
  [...raw.trim()].slice(0, CATALOG_QUERY_MAX).join("");

type VariantDto = DesignableProductDto["variants"][number];

const sizeOf = ({ name, sku }: VariantDto) => goodsSize(name ?? "", sku);

/**
 * A group of the BE as the dialog shows it: the product and its variants a design may start on, from the smallest size
 * to the largest (the BE sends them in no order a customer would look for).
 */
export const toDesignable = (group: DesignableProductDto): DesignableProduct => ({
  productId: group.productId,
  title: group.productName,
  image: group.imageUrl ?? null,
  variants: [...group.variants]
    .sort((a, b) => bySize(sizeOf(a), sizeOf(b)))
    .map(({ slug, sku, name, imageUrl }) => ({
      slug,
      sku,
      name: name?.trim() || null,
      image: imageUrl ?? null,
    })),
});

/**
 * The variants of one product a design can be copied to, for "Nhân bản sang quy cách khác": that product's group
 * (kltn-docs 12 §4.7). None when the product is no longer on the storefront.
 */
export async function productVariantsOf(productId: string, signal?: AbortSignal) {
  const page = await getDesignableProducts({ productId, page: 1, size: 1 }, signal);
  return page.items.flatMap((group) => toDesignable(group).variants);
}

/**
 * The designable products page after page for "Thiết kế mới" (`fetchNextPage` reads the next), searched by `q`. A new
 * `q` is a new query: the read of the previous text is called off through its signal. A refetch reads every loaded
 * page again, so coming back to the tab does not trigger one.
 */
export function useDesignableCataloguePages(q: string, enabled: boolean) {
  const params = { q, size: DESIGNABLE_PAGE_SIZE };
  return useInfiniteQuery({
    queryKey: [...catalogKeys.all, "designable", params] as const,
    queryFn: ({ pageParam, signal }) =>
      getDesignableProducts({ ...params, page: pageParam }, signal),
    initialPageParam: 1,
    getNextPageParam: (last) => (last.hasNext ? last.page + 1 : undefined),
    enabled,
    placeholderData: keepPreviousData, // the previous text's products stay while the next loads
    retry: retryTransient,
    ...QUERY_TIMES.list,
    refetchOnWindowFocus: false,
  });
}
