import { vi } from "vitest";

import { api } from "@/lib/api/client";
import {
  createMockCatalog,
  seedMockCatalog,
  type MockProduct,
} from "@/lib/api/mock-fixtures/catalog";
import { fakeBackend } from "@/test/fake-backend";

/** The goods a design may start on, as GET /catalog/designable-products answers. */
const designablePage = (slugs: readonly string[], hasNext: boolean) => ({
  items: slugs.map((slug, index) => ({
    productId: `7c1f0a00-0000-4000-8000-${String(index).padStart(12, "0")}`,
    productName: slug,
    variants: [
      {
        variantId: `7c1f0a00-0000-4000-9000-${String(index).padStart(12, "0")}`,
        sku: slug.toUpperCase(),
        slug,
      },
    ],
  })),
  page: 0,
  size: 50,
  totalElements: slugs.length,
  totalPages: 1,
  hasNext,
  hasPrevious: false,
});

/** The catalogue's reads over the mock goods, and which of them take a design. */
export function catalogBackend({
  seed = seedMockCatalog(),
  designable = ["cup-paper-8oz-wht"],
  moreDesignable = false,
}: { seed?: MockProduct[]; designable?: readonly string[]; moreDesignable?: boolean } = {}) {
  fakeBackend({
    catalog: createMockCatalog(seed),
    others: (url) =>
      url === "/catalog/designable-products"
        ? { data: designablePage(designable, moreDesignable) }
        : undefined,
  });
}

/** The query of every call made to an address, in their order. */
export const paramsOf = (url: string) =>
  vi
    .mocked(api.get)
    .mock.calls.filter(([asked]) => asked === url)
    .map(([, config]) => (config as { params?: Record<string, unknown> } | undefined)?.params);
