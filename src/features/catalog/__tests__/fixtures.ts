/** BE-shaped catalogue answers as the real API sends them (NON_NULL drops every null field). */
export const productId = "7c1f0a00-0000-4000-8000-000000000001";

export const variantId = "7c1f0a00-0000-4000-8000-000000000a00";

/** A card of GET /catalog/variants: one variant on the storefront (kltn-docs 13 chốt lại 2026-12-02). */
export const beCard = {
  variantId,
  productId,
  sku: "CUP-PAPER-8OZ-WHT",
  slug: "cup-paper-8oz-wht",
  title: "Ly giấy 2 lớp 8oz · Ly 8oz trắng",
};

export const bePage = (overrides: Record<string, unknown> = {}) => ({
  items: [beCard],
  page: 0,
  size: 12,
  totalElements: 1,
  totalPages: 1,
  hasNext: false,
  hasPrevious: false,
  ...overrides,
});

/** GET /catalog/variants/{slug}: the variant, its product's facts and its siblings. */
export const beVariant = {
  variantId,
  productId,
  sku: "CUP-PAPER-8OZ-WHT",
  slug: "cup-paper-8oz-wht",
  title: "Ly giấy 2 lớp 8oz · Ly 8oz trắng",
  productName: "Ly giấy 2 lớp 8oz",
  descriptionHtml: "<p>Ly giấy hai lớp cách nhiệt.</p>",
  ownDescription: false,
  siblings: [
    { variantId, sku: "CUP-PAPER-8OZ-WHT", slug: "cup-paper-8oz-wht" },
    {
      variantId: "7c1f0a00-0000-4000-8000-000000000a01",
      sku: "CUP-PAPER-8OZ-KRAFT",
      slug: "cup-paper-8oz-kraft",
    },
  ],
  galleryUrl: "/api/v1/catalog/variants/cup-paper-8oz-wht/gallery",
};

export const beGallery = {
  images: [
    {
      id: "7c1f0a00-0000-4000-8000-000000000101",
      sku: "CUP-PAPER-8OZ-KRAFT",
      url: "https://cdn.example.vn/p/kraft.jpg",
      sortOrder: 1,
      primary: false,
    },
    {
      id: "7c1f0a00-0000-4000-8000-000000000102",
      sku: "CUP-PAPER-8OZ-WHT",
      url: "https://cdn.example.vn/p/white.jpg",
      altText: "Ly trắng",
      sortOrder: 0,
      primary: true,
    },
  ],
};
