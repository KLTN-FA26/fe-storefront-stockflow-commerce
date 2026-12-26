/**
 * In-memory B2B catalogue that mirrors the BE contract, for USE_MOCK=true and tests.
 *
 * The storefront reads by variant (kltn-docs 13 chốt lại 2026-12-02): shapes follow
 * `CatalogVariantCardResponse`, `CatalogVariantResponse`, `CatalogGalleryResponse`, `SkuAvailabilityResponse` and
 * `PriceScheduleResponse`; rules follow `StorefrontVariantController` and `CatalogController` (develop):
 *  - list/search: zero-based pages, sort relevance|newest|title (price is UNSUPPORTED_PARAMETER),
 *    q over 100 characters (code points, after trim) is VALIDATION_FAILED;
 *  - a variant taken off the storefront, or an unknown slug, is 404 NOT_FOUND; its alternatives never are (Q8);
 *  - /availability (a customer's own SKUs) knows IN_STOCK / LOW_STOCK (≤ 5 units) / OUT_OF_STOCK, unknown SKUs are
 *    OUT_OF_STOCK; /prices leaves out a SKU with no price;
 *  - every call needs a signed-in caller; availability and prices need a CUSTOMER (mock: always).
 * NON_NULL serialisation: absent optional fields are omitted, never sent as null.
 * Intentionally independent from mock-data.ts (legacy, non-BE shapes).
 */

export interface MockPriceTier {
  minQuantity: number;
  unitPrice: number;
}

export interface MockVariant {
  sku: string;
  /** BE #493: the variant's name, axis values and own description (HTML); absent on most seed rows. */
  name?: string;
  options?: Array<{ axisCode: string; axisName: string; valueCode: string; label: string }>;
  description?: string;
  /** Units available to promise. */
  stock: number;
  /** Taken off the storefront (kltn-docs 13 BR-19): its page answers 404, its slug still finds alternatives (Q8). */
  unlisted?: boolean;
  /** The customer's price list; absent = no price (left out of /prices). */
  tiers?: MockPriceTier[];
  source?: "CUSTOMER" | "SEGMENT" | "BASE";
  /** The listing's own price shown by the detail; absent = no base price (the detail answers 409). */
  listPrice?: number;
}

/** BE `product.products.kind`: a CUSTOMIZABLE product's variants carry design templates. */
export type MockProductKind = "STANDARD" | "CUSTOMIZABLE";

export interface MockProduct {
  productId: string;
  slug: string;
  title: string;
  kind: MockProductKind;
  description?: string;
  seoTitle?: string;
  /** BE #493 (ADR-0013): brand and descriptive attributes of the product page (no category — docs A12). */
  brand?: { id: string; name: string; slug: string };
  attributes?: Array<{
    code: string;
    name: string;
    dataType: string;
    values?: string[];
    text?: string;
  }>;
  /** Position in the "newest" order: higher = listed more recently. */
  listedOrder: number;
  /** Not published: invisible everywhere. */
  published?: boolean;
  variants: MockVariant[];
  /** Pictures keyed by SKU; the first is the primary image. */
  images: Array<{ sku?: string; url: string; altText?: string; primary?: boolean }>;
}

export interface MockResult {
  status: number;
  data: unknown;
  headers?: Record<string, string>;
}

export const LOW_STOCK_THRESHOLD = 5; // BE stockflow.catalog.availability.low-stock-threshold
export const MAX_SKUS_PER_REQUEST = 50;
const MAX_PAGE_SIZE = 200;
const MAX_QUERY = 100;
// BE @RateLimit(limit = 30, perSeconds = 10, key = USER) on CatalogSearchController.suggestions

/** BE SearchQueryNormalizer bound: trimmed text, counted in code points. */
const tooLong = (q: string) => [...q.trim()].length > MAX_QUERY;
const queryTooLong = () =>
  fail(400, "VALIDATION_FAILED", "Search text must be at most 100 characters", [
    { field: "q", message: "must be at most 100 characters" },
  ]);

const ok = (data: unknown): MockResult => ({
  status: 200,
  data: { success: true, data, timestamp: new Date().toISOString() },
});

const fail = (
  status: number,
  errorCode: string,
  message: string,
  fieldErrors?: Array<{ field: string; message: string }>,
): MockResult => ({
  status,
  data: {
    success: false,
    errorCode,
    message,
    ...(fieldErrors ? { fieldErrors } : {}),
    correlationId: `mock-${Date.now()}`,
    timestamp: new Date().toISOString(),
  },
});

const SKU_RE = /^[A-Z0-9][A-Z0-9._-]{0,63}$/;

/** A variant's storefront slug, as the BE derives it from the SKU (`Slugs.of`); the BE's id suffix is left out. */
export const variantSlugOf = (sku: string) =>
  sku
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-|-$/g, "");

/** A variant's id in the mock: stable per product and position. */
export const mockVariantId = (productId: string, index: number) =>
  `${productId.slice(0, 24)}${(0xa00 + index).toString(16).padStart(12, "0")}`;
const fold = (text: string) =>
  text.normalize("NFD").replace(/[̀-ͯ]/g, "").replaceAll("đ", "d").replaceAll("Đ", "D").toLowerCase();

function toInt(value: unknown, fallback: number): number {
  if (value === undefined || value === null || value === "") return fallback;
  const n = Number(value);
  return Number.isInteger(n) ? n : Number.NaN;
}

const asList = (value: unknown): string[] =>
  value === undefined ? [] : (Array.isArray(value) ? value : [value]).map((v) => String(v));

export function availabilityOf(stock: number): "IN_STOCK" | "LOW_STOCK" | "OUT_OF_STOCK" {
  if (stock <= 0) return "OUT_OF_STOCK";
  return stock <= LOW_STOCK_THRESHOLD ? "LOW_STOCK" : "IN_STOCK";
}

export function createMockCatalog(seed: readonly MockProduct[]) {
  const products: MockProduct[] = seed.map((p) => structuredClone(p));
  const visible = () => products.filter((p) => p.published !== false);
  const variantOf = (sku: string) =>
    visible()
      .flatMap((p) => p.variants)
      .find((v) => v.sku === sku);

  /** BE rule: the primary image leads, then the listing order (several variants may each have a primary). */
  const isPrimary = (product: MockProduct, index: number) =>
    product.images[index]?.primary ?? (index === 0 && !product.images.some((i) => i.primary));
  const leadImage = (product: MockProduct) =>
    product.images
      .map((image, index) => ({ image, index }))
      .sort(
        (a, b) =>
          Number(isPrimary(product, b.index)) - Number(isPrimary(product, a.index)) ||
          a.index - b.index,
      )[0]?.image;

  const imageId = (product: MockProduct, index: number) =>
    `${product.productId.slice(0, 24)}${String(index + 1).padStart(12, "0")}`;

  /** Every variant page on the storefront (13 BR-19): published product, variant not taken off. */
  const pages = () =>
    visible().flatMap((product) =>
      product.variants.flatMap((variant, index) =>
        variant.unlisted ? [] : [{ product, variant, index, slug: variantSlugOf(variant.sku) }],
      ),
    );
  type Page = ReturnType<typeof pages>[number];
  // As the BE names a variant's page (CatalogProjectionService.variantTitle): its own name when that already starts
  // with the product's, else "product · variant"; the product's name for a variant without one.
  const titleOf = ({ product, variant }: Page) => {
    const name = variant.name?.trim();
    if (!name) return product.title;
    return name.toLowerCase().startsWith(product.title.trim().toLowerCase())
      ? name
      : `${product.title} · ${name}`;
  };
  /** The variant's own picture, else the product's lead one. */
  const imageOfPage = ({ product, variant }: Page) =>
    product.images.find((image) => image.sku === variant.sku) ?? leadImage(product);
  const card = (page: Page) => ({
    variantId: mockVariantId(page.product.productId, page.index),
    productId: page.product.productId,
    sku: page.variant.sku,
    slug: page.slug,
    title: titleOf(page),
    ...(imageOfPage(page) ? { primaryImageUrl: imageOfPage(page)!.url } : {}),
  });
  const options = (variant: MockVariant) => (variant.options ? { options: variant.options } : {});

  return {
    /** GET /catalog/variants?q=&sort=&page=&size= — one card per variant on the storefront. */
    variantList(
      query: { q?: unknown; sort?: unknown; page?: unknown; size?: unknown } = {},
    ): MockResult {
      const page = toInt(query.page, 0);
      const size = toInt(query.size, 20);
      if (!(page >= 0) || !(size >= 1) || size > MAX_PAGE_SIZE) {
        return fail(
          400,
          "UNSUPPORTED_PARAMETER",
          `page must be >= 0 and size between 1 and ${MAX_PAGE_SIZE}`,
        );
      }
      const sortText = typeof query.sort === "string" ? query.sort.trim().toLowerCase() : "";
      if (sortText && !["relevance", "newest", "title"].includes(sortText)) {
        return fail(400, "UNSUPPORTED_PARAMETER", "Sort must be one of relevance, newest, title");
      }
      const q = typeof query.q === "string" ? query.q : "";
      if (tooLong(q)) return queryTooLong();
      const terms = fold(q)
        .split(/[^a-z0-9]+/)
        .filter(Boolean);
      let found = pages().filter((p) =>
        terms.every(
          (term) => fold(titleOf(p)).includes(term) || fold(p.variant.sku).includes(term),
        ),
      );
      const sort = sortText || (terms.length > 0 ? "relevance" : "newest");
      found =
        sort === "title"
          ? found.sort((a, b) => fold(titleOf(a)).localeCompare(fold(titleOf(b))))
          : found.sort(
              (a, b) => b.product.listedOrder - a.product.listedOrder || a.index - b.index,
            );
      const totalPages = Math.ceil(found.length / size);
      return ok({
        items: found.slice(page * size, (page + 1) * size).map(card),
        page,
        size,
        totalElements: found.length,
        totalPages,
        hasNext: page + 1 < totalPages,
        hasPrevious: page > 0,
      });
    },

    /** GET /catalog/variants/{slug}: the variant, its product's facts and its siblings on the storefront. */
    variantDetail(slug: string): MockResult {
      const page = pages().find((p) => p.slug === slug);
      if (!page) return fail(404, "NOT_FOUND", "Resource not found");
      const { product, variant } = page;
      const description = variant.description ?? product.description;
      return ok({
        variantId: mockVariantId(product.productId, page.index),
        productId: product.productId,
        sku: variant.sku,
        slug: page.slug,
        title: titleOf(page),
        productName: product.title,
        ...(description ? { descriptionHtml: description } : {}),
        ownDescription: variant.description !== undefined,
        ...(product.seoTitle ? { seoTitle: product.seoTitle } : {}),
        options: variant.options ?? [],
        ...(product.brand ? { brand: product.brand } : {}),
        attributes: product.attributes ?? [],
        siblings: pages()
          .filter((p) => p.product === product)
          .map((p) => ({
            variantId: mockVariantId(product.productId, p.index),
            sku: p.variant.sku,
            slug: p.slug,
            ...(p.variant.name ? { name: p.variant.name } : {}),
            ...options(p.variant),
          })),
        galleryUrl: `/api/v1/catalog/variants/${page.slug}/gallery`,
        kind: product.kind,
      });
    },

    /** GET /catalog/variants/{slug}/gallery: the variant's own images, else its product's. */
    variantGallery(slug: string): MockResult {
      const page = pages().find((p) => p.slug === slug);
      if (!page) return fail(404, "NOT_FOUND", "Resource not found");
      const { product, variant } = page;
      const all = product.images.map((image, index) => ({ image, index }));
      const own = all.filter(({ image }) => image.sku === variant.sku);
      return ok({
        images: (own.length ? own : all).map(({ image, index }) => ({
          id: imageId(product, index),
          ...(image.sku ? { sku: image.sku } : {}),
          url: image.url,
          ...(image.altText ? { altText: image.altText } : {}),
          sortOrder: index,
          primary: isPrimary(product, index),
        })),
      });
    },

    /** GET /catalog/variants/{slug}/alternatives (13 Q8): never 404, empty when nothing is left to offer. */
    alternatives(slug: string): MockResult {
      const product = visible().find((p) => p.variants.some((v) => variantSlugOf(v.sku) === slug));
      return ok(
        pages()
          .filter((p) => p.product === product && p.slug !== slug)
          .map(card),
      );
    },

    /** GET /catalog/products/availability?sku=…&sku=… */
    availability(skuParam: unknown): MockResult {
      const codes = asList(skuParam);
      if (codes.length === 0) return fail(400, "VALIDATION_FAILED", "At least one sku is required");
      const skus = new Set<string>();
      for (const code of codes) {
        const sku = code.trim().toUpperCase();
        if (!SKU_RE.test(sku)) return fail(400, "VALIDATION_FAILED", `Malformed sku: ${code}`);
        skus.add(sku);
      }
      if (skus.size > MAX_SKUS_PER_REQUEST) {
        return fail(400, "VALIDATION_FAILED", `At most ${MAX_SKUS_PER_REQUEST} skus per request`);
      }
      return ok(
        [...skus].map((sku) => ({ sku, availability: availabilityOf(variantOf(sku)?.stock ?? 0) })),
      );
    },

    /** GET /catalog/products/prices?sku=…&sku=… — a SKU with no price is left out. */
    prices(skuParam: unknown): MockResult {
      const codes = asList(skuParam);
      if (codes.length === 0 || codes.length > MAX_SKUS_PER_REQUEST) {
        return fail(400, "VALIDATION_FAILED", `Between 1 and ${MAX_SKUS_PER_REQUEST} skus`);
      }
      const skus = [...new Set(codes.map((c) => c.trim().toUpperCase()))];
      return ok(
        skus.flatMap((sku) => {
          const variant = variantOf(sku);
          if (!variant?.tiers?.length) return [];
          const tiers = [...variant.tiers].sort((a, b) => a.minQuantity - b.minQuantity);
          return [
            {
              sku,
              source: variant.source ?? "BASE",
              moq: tiers[0]!.minQuantity,
              currency: "VND",
              tiers,
            },
          ];
        }),
      );
    },

    /* ── Reads and writes the order book needs (checkout is one BE transaction) ── */

    /** The customer's checkout price (BE checkoutPrices): the tier the SKU's total quantity reaches. */
    checkoutPrice(
      sku: string,
      quantity: number,
    ): { price: number } | { error: "NOT_PURCHASABLE" | "NO_PRICE" | "BELOW_MOQ" } {
      const variant = variantOf(sku);
      if (!variant) return { error: "NOT_PURCHASABLE" };
      const tiers = [...(variant.tiers ?? [])].sort((a, b) => a.minQuantity - b.minQuantity);
      if (tiers.length === 0) return { error: "NO_PRICE" };
      const reached = tiers.filter((t) => t.minQuantity <= quantity).at(-1);
      return reached ? { price: reached.unitPrice } : { error: "BELOW_MOQ" };
    },

    stockOf: (sku: string) => variantOf(sku)?.stock ?? 0,

    /** Holds units for an order (inventory.reserve); false when there are not enough. */
    reserve(sku: string, quantity: number): boolean {
      const variant = variantOf(sku);
      if (!variant || variant.stock < quantity) return false;
      variant.stock -= quantity;
      return true;
    },

    release(sku: string, quantity: number) {
      const variant = variantOf(sku);
      if (variant) variant.stock += quantity;
    },
  };
}

export type MockCatalog = ReturnType<typeof createMockCatalog>;

/* ── Seed ─────────────────────────────────────────────────────────────── */

const id = (n: number) => `7c1f0a00-0000-4000-8000-${n.toString(16).padStart(12, "0")}`;
const LOGO = "/logo.png";

interface Spec {
  slug: string;
  title: string;
  /** Absent = STANDARD. */
  kind?: MockProductKind;
  description?: string;
  variants: Array<{
    sku: string;
    stock: number;
    price?: number;
    bulk?: number;
    source?: "CUSTOMER" | "SEGMENT" | "BASE";
    moq?: number;
    /** No base price at all: the BE detail then answers 409 PRICE_NOT_AVAILABLE. */
    noListPrice?: boolean;
  }>;
}

const SPECS: Spec[] = [
  {
    slug: "ly-giay-2-lop-8oz",
    title: "Ly giấy 2 lớp 8oz",
    kind: "CUSTOMIZABLE",
    description:
      "Ly giấy hai lớp cách nhiệt, miệng 80 mm, đóng thùng 1.000 cái.\nPhù hợp cà phê mang đi và đồ uống nóng.",
    variants: [
      {
        sku: "CUP-PAPER-8OZ-WHT",
        stock: 120000,
        price: 780,
        bulk: 720,
        moq: 1000,
        source: "CUSTOMER",
      },
      { sku: "CUP-PAPER-8OZ-KRAFT", stock: 3, price: 820, moq: 1000, source: "CUSTOMER" },
    ],
  },
  {
    slug: "ly-giay-2-lop-12oz",
    title: "Ly giấy 2 lớp 12oz",
    kind: "CUSTOMIZABLE",
    description: "Ly giấy hai lớp 12oz, miệng 90 mm.",
    variants: [
      {
        sku: "CUP-PAPER-12OZ-WHT",
        stock: 60000,
        price: 980,
        bulk: 910,
        moq: 1000,
        source: "SEGMENT",
      },
    ],
  },
  {
    slug: "ly-nhua-pet-500ml",
    title: "Ly nhựa PET 500ml",
    kind: "CUSTOMIZABLE",
    description: "Ly nhựa PET trong suốt 500 ml, dùng cho trà sữa và đồ uống lạnh.",
    variants: [{ sku: "CUP-PET-500ML", stock: 0, price: 1250, moq: 500, source: "BASE" }],
  },
  {
    slug: "ly-giay-in-logo",
    title: "Ly giấy in logo theo yêu cầu",
    kind: "CUSTOMIZABLE",
    description: "Ly in thương hiệu riêng. Chúng tôi báo giá theo thiết kế.",
    variants: [{ sku: "CUP-CUSTOM-LOGO", stock: 20000 }],
  },
  {
    slug: "hop-giay-mang-di-m",
    title: "Hộp giấy mang đi size M",
    variants: [
      { sku: "BOX-TAKEAWAY-M", stock: 8000, price: 2100, bulk: 1950, moq: 200, source: "BASE" },
    ],
  },
  {
    slug: "tui-giay-kraft",
    title: "Túi giấy kraft quai xoắn",
    kind: "CUSTOMIZABLE",
    description: "Túi giấy kraft nâu, quai xoắn, nhiều cỡ.",
    variants: [
      { sku: "BAG-KRAFT-M", stock: 15000, price: 1800, bulk: 1650, moq: 500, source: "BASE" },
      { sku: "BAG-KRAFT-L", stock: 0, price: 2400, moq: 500, source: "BASE" },
    ],
  },
  {
    slug: "nap-ly-90mm",
    title: "Nắp ly 90 mm",
    variants: [
      { sku: "LID-90MM-BLK", stock: 90000, price: 250, bulk: 220, moq: 2000, source: "BASE" },
    ],
  },
  {
    slug: "ong-hut-giay",
    title: "Ống hút giấy 6 mm",
    variants: [{ sku: "STRAW-PAPER-6MM", stock: 4, price: 180, moq: 5000, source: "BASE" }],
  },
  {
    slug: "khay-giay-4-ly",
    title: "Khay giấy đựng 4 ly",
    variants: [{ sku: "TRAY-PAPER-4CUP", stock: 5200, price: 1500, moq: 300, source: "BASE" }],
  },
  {
    slug: "ly-nhua-pp-mo",
    title: "Ly nhựa PP mờ",
    kind: "CUSTOMIZABLE",
    description: "Ly nhựa PP mờ, bền, dùng cho trà sữa và nước ép.",
    variants: [
      {
        sku: "CUP-PP-500ML",
        stock: 90000,
        price: 620,
        bulk: 560,
        moq: 1000,
        source: "CUSTOMER",
      },
      {
        sku: "CUP-PP-700ML",
        stock: 64000,
        price: 720,
        bulk: 660,
        moq: 1000,
        source: "CUSTOMER",
      },
    ],
  },
  {
    slug: "ly-giay-kraft-12oz",
    title: "Ly giấy kraft 12oz",
    kind: "CUSTOMIZABLE",
    description: "Ly giấy kraft nâu 12oz, giữ màu giấy mộc.",
    variants: [{ sku: "CUP-KRAFT-12OZ", stock: 22000, price: 1080, moq: 1000, source: "BASE" }],
  },
  {
    slug: "tui-giay-kraft-trang",
    title: "Túi giấy trắng quai xoắn",
    kind: "CUSTOMIZABLE",
    description: "Túi giấy trắng, quai xoắn, hợp hộp bánh và hộp cơm.",
    variants: [
      {
        sku: "BAG-WHITE-M",
        stock: 18000,
        price: 2900,
        bulk: 2700,
        moq: 500,
        source: "BASE",
      },
    ],
  },
  {
    slug: "tui-giay-kraft-nho",
    title: "Túi giấy kraft cỡ nhỏ",
    kind: "CUSTOMIZABLE",
    variants: [{ sku: "BAG-KRAFT-S", stock: 26000, price: 1500, moq: 500, source: "BASE" }],
  },
  {
    slug: "ly-giay-kraft-16oz",
    title: "Ly giấy kraft 16oz",
    kind: "CUSTOMIZABLE",
    variants: [{ sku: "CUP-KRAFT-16OZ", stock: 3000, noListPrice: true }],
  },
  {
    slug: "hop-banh-giay-trang",
    title: "Hộp bánh giấy trắng",
    kind: "CUSTOMIZABLE",
    description: "Hộp giấy nắp liền, in được cả nắp, đáy và bốn mặt quanh.",
    variants: [
      { sku: "BOX-WHITE-M", stock: 12000, price: 4200, bulk: 3900, moq: 500, source: "BASE" },
    ],
  },
  {
    slug: "giay-in-a4",
    title: "Giấy in A4 định lượng 80",
    variants: [{ sku: "PAPER-A4-80", stock: 700, price: 78000, moq: 5, source: "BASE" }],
  },
];

export function seedMockCatalog(): MockProduct[] {
  return enrichPaperCup(seedFromSpecs());
}

function seedFromSpecs(): MockProduct[] {
  return SPECS.map((spec, index) => ({
    productId: id(index + 1),
    slug: spec.slug,
    title: spec.title,
    kind: spec.kind ?? "STANDARD",
    ...(spec.description ? { description: spec.description } : {}),
    listedOrder: SPECS.length - index,
    variants: spec.variants.map((v) => ({
      sku: v.sku,
      stock: v.stock,
      // The listing price the detail shows; SKUs without a customer price keep one too.
      ...(v.noListPrice ? {} : { listPrice: v.price ?? 9500 }),
      ...(v.price !== undefined
        ? {
            source: v.source ?? "BASE",
            tiers: [
              { minQuantity: v.moq ?? 1, unitPrice: v.price },
              ...(v.bulk !== undefined
                ? [{ minQuantity: (v.moq ?? 1) * 5, unitPrice: v.bulk }]
                : []),
            ],
          }
        : {}),
    })),
    images: [
      ...spec.variants.map((v) => ({ sku: v.sku, url: LOGO, altText: `${spec.title} · ${v.sku}` })),
    ],
  }));
}

const CUP_COLOR = (valueCode: string, label: string) => [
  { axisCode: "COLOR", axisName: "Màu", valueCode, label },
];

/**
 * The 8oz paper cup carries what the product page shows since BE #493: an HTML description, brand,
 * descriptive attributes, and two variants on a colour axis - the kraft one with its own description.
 */
function enrichPaperCup(products: MockProduct[]): MockProduct[] {
  return products.map((product) =>
    product.slug !== "ly-giay-2-lop-8oz"
      ? product
      : {
          ...product,
          description:
            "<p>Ly giấy <strong>hai lớp</strong> cách nhiệt, miệng 80 mm, đóng thùng 1.000 cái.</p>" +
            "<ul><li><p>Cà phê mang đi</p></li><li><p>Đồ uống nóng</p></li></ul>",
          brand: { id: id(901), name: "StockFlow Pack", slug: "stockflow-pack" },
          attributes: [
            { code: "MATERIAL", name: "Chất liệu", dataType: "SELECT", values: ["Giấy"] },
            { code: "WALL", name: "Số lớp", dataType: "TEXT", text: "2 lớp" },
          ],
          variants: product.variants.map((variant) =>
            variant.sku === "CUP-PAPER-8OZ-KRAFT"
              ? {
                  ...variant,
                  name: "Ly 8oz kraft",
                  options: CUP_COLOR("KRAFT", "Kraft"),
                  description: "<p>Giấy <em>kraft</em> nâu tự nhiên, hợp quán phong cách mộc.</p>",
                }
              : { ...variant, name: "Ly 8oz trắng", options: CUP_COLOR("WHITE", "Trắng") },
          ),
        },
  );
}
