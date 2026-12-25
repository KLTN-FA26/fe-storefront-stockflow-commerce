import { afterEach, describe, expect, it, vi } from "vitest";
import { z } from "zod";

import { api } from "@/lib/api/client";
import { getAvailability } from "@/lib/catalog/api";

import {
  getCatalogVariant,
  getCatalogVariantGallery,
  getCatalogVariants,
  getSearchSuggestions,
  getWholeCatalog,
} from "../api";
import { beCard, beGallery, bePage, beVariant } from "./fixtures";

afterEach(() => vi.restoreAllMocks());

describe("catalogue API (BE StorefrontVariantController, kltn-docs 13 chốt lại 2026-12-02)", () => {
  it("lists /catalog/variants with the BE's 0-based page and without empty filters", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValueOnce({ data: bePage({ page: 2 }) });

    const page = await getCatalogVariants({ page: 3, size: 12 });

    expect(get).toHaveBeenCalledWith("/catalog/variants", {
      params: { q: undefined, sort: undefined, page: 2, size: 12 },
    });
    expect(page.page).toBe(3);
  });

  it("sends the trimmed search text and the sort", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValueOnce({ data: bePage() });
    await getCatalogVariants({ q: "  ly giấy ", sort: "title", page: 1, size: 12 });
    expect(get.mock.calls[0]?.[1]).toMatchObject({
      params: { q: "ly giấy", sort: "title", page: 0, size: 12 },
    });
  });

  it("never sends a negative page, and refuses text the BE would refuse without calling it", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValue({ data: bePage() });
    await getCatalogVariants({ page: 0, size: 12 });
    expect(get.mock.calls[0]?.[1]).toMatchObject({ params: { page: 0 } });

    await expect(
      getCatalogVariants({ q: "x".repeat(101), page: 1, size: 12 }),
    ).rejects.toBeInstanceOf(z.ZodError);
    expect(get).toHaveBeenCalledTimes(1);
  });

  it("reads the whole catalogue in the largest pages there are, and lists a variant once", async () => {
    const pages = [
      { items: [beCard, { ...beCard, slug: "b" }], page: 0, totalPages: 3, totalElements: 5 },
      // "b" moved to the second page between two reads.
      { items: [{ ...beCard, slug: "b" }], page: 1, totalPages: 3, totalElements: 5 },
      { items: [{ ...beCard, slug: "c" }], page: 2, totalPages: 3, totalElements: 5 },
    ];
    const get = vi.spyOn(api, "get").mockImplementation(async (_url, config) => {
      const { page } = (config as { params: { page: number } }).params;
      return { data: bePage(pages[page]) };
    });
    const whole = await getWholeCatalog("title");
    expect(whole.items.map(({ slug }) => slug)).toEqual([beCard.slug, "b", "c"]);
    expect(whole.totalElements).toBe(5);
    expect(get.mock.calls.map(([, config]) => config?.params)).toEqual(
      [0, 1, 2].map((page) => ({ q: undefined, sort: "title", page, size: 200 })),
    );
  });

  it("reads one variant's page by slug, encoding it", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValueOnce({ data: beVariant });
    await expect(getCatalogVariant("ly giấy/8oz")).resolves.toMatchObject({ slug: beVariant.slug });
    expect(get).toHaveBeenCalledWith("/catalog/variants/ly%20gi%E1%BA%A5y%2F8oz", {});
  });

  it("reads the gallery of a variant", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValueOnce({ data: beGallery });
    const gallery = await getCatalogVariantGallery("cup-paper-8oz-wht");
    expect(get).toHaveBeenCalledWith("/catalog/variants/cup-paper-8oz-wht/gallery", {});
    expect(gallery.images).toHaveLength(2);
  });

  it("rejects with a ZodError when the BE breaks the contract", async () => {
    vi.spyOn(api, "get").mockResolvedValueOnce({
      data: { ...beVariant, siblings: [{ slug: "no-sku" }] },
    });
    await expect(getCatalogVariant("cup-paper-8oz-wht")).rejects.toBeInstanceOf(z.ZodError);
  });

  it("asks the first 5 variants the search finds, and only for 2 characters or more", async () => {
    const empty = {
      items: [],
      page: 0,
      size: 5,
      totalElements: 0,
      totalPages: 0,
      hasNext: false,
      hasPrevious: false,
    };
    const get = vi.spyOn(api, "get").mockResolvedValueOnce({ data: empty });
    await expect(getSearchSuggestions("l")).rejects.toBeInstanceOf(z.ZodError);
    expect(get).not.toHaveBeenCalled();
    await getSearchSuggestions(" ly ");
    expect(get).toHaveBeenCalledWith("/catalog/variants", {
      params: { q: "ly", sort: "relevance", page: 0, size: 5 },
    });
  });
});

describe("stock reads (BE CatalogController)", () => {
  it("repeats `sku` the way Spring binds a List, not as sku[]", async () => {
    const get = vi.spyOn(api, "get").mockResolvedValueOnce({ data: [] });
    await getAvailability(["cup-1", "CUP-2", "cup-1"]);

    const config = get.mock.calls[0]?.[1];
    expect(get.mock.calls[0]?.[0]).toBe("/catalog/products/availability");
    // What axios really puts on the wire for this config.
    expect(api.getUri({ url: "/catalog/products/availability", ...config })).toBe(
      "/api/catalog/products/availability?sku=CUP-1&sku=CUP-2",
    );
  });

  it("splits more than 50 SKUs into calls of at most 50 (BE maxSkusPerRequest) and joins the answers", async () => {
    const skus = Array.from({ length: 120 }, (_, i) => `SKU-${i}`);
    const get = vi.spyOn(api, "get").mockImplementation(async (_url, config) => {
      const asked = (config?.params as { sku: string[] }).sku;
      return { data: asked.map((sku) => ({ sku, availability: "IN_STOCK" })) };
    });

    const result = await getAvailability(skus);

    expect(get).toHaveBeenCalledTimes(3);
    expect(
      get.mock.calls.map(([, config]) => (config?.params as { sku: string[] }).sku.length),
    ).toEqual([50, 50, 20]);
    expect(result).toHaveLength(120);
  });

  it("asks nothing for no SKUs and refuses a malformed one without calling the BE", async () => {
    const get = vi.spyOn(api, "get");
    await expect(getAvailability([])).resolves.toEqual([]);
    await expect(getAvailability(["has space"])).rejects.toBeInstanceOf(z.ZodError);
    expect(get).not.toHaveBeenCalled();
  });
});
