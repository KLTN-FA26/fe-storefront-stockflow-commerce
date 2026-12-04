import { AxiosError, type AxiosResponse } from "axios";
import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api/error";

import { createMockCatalog, seedMockCatalog } from "@/lib/api/mock-fixtures/catalog";
import { skuAvailabilitiesDtoSchema } from "@/lib/catalog/schemas";

import {
  catalogAlternativesDtoSchema,
  catalogGalleryDtoSchema,
  catalogVariantCardPageDtoSchema,
  catalogVariantDetailDtoSchema,
} from "../schemas";

// USE_MOCK must answer what the real BE answers, or the screens are tested against a fiction.
// Lives on the feature side: features may import lib, lib may not import features.
const dataOf = (result: { data: unknown }) => (result.data as { data: unknown }).data;
const catalog = createMockCatalog(seedMockCatalog());
const cards = catalogVariantCardPageDtoSchema.parse(
  dataOf(catalog.variantList({ size: 200 })),
).items;

describe("mock catalogue satisfies the FE catalogue contract (by variant, kltn-docs 13 chốt lại 2026-12-02)", () => {
  it("answers GET /catalog/variants with a page the schema accepts, on every page", () => {
    for (const page of [0, 1]) {
      const answer = catalog.variantList({ page, size: 12 });
      expect(catalogVariantCardPageDtoSchema.safeParse(dataOf(answer)).success).toBe(true);
    }
  });

  it("answers every variant's page, gallery and alternatives with bodies the schemas accept", () => {
    for (const { slug } of cards) {
      expect(
        catalogVariantDetailDtoSchema.safeParse(dataOf(catalog.variantDetail(slug))).success,
      ).toBe(true);
      expect(catalogGalleryDtoSchema.safeParse(dataOf(catalog.variantGallery(slug))).success).toBe(
        true,
      );
      expect(
        catalogAlternativesDtoSchema.safeParse(dataOf(catalog.alternatives(slug))).success,
      ).toBe(true);
    }
  });

  it("tells a customizable product's variant from a standard one's, as the schema reads it", () => {
    expect(
      catalogVariantDetailDtoSchema.parse(dataOf(catalog.variantDetail("bag-kraft-m"))).kind,
    ).toBe("CUSTOMIZABLE");
    expect(
      catalogVariantDetailDtoSchema.parse(dataOf(catalog.variantDetail("lid-90mm-blk"))).kind,
    ).toBe("STANDARD");
  });

  it("refuses like the BE, with the ApiResponse error envelope the client reads", () => {
    // What client.ts does with a non-2xx answer: ApiError.from(the AxiosError).
    const asApiError = (result: { status: number; data: unknown }) =>
      ApiError.from(
        new AxiosError("refused", "ERR_BAD_REQUEST", undefined, undefined, {
          status: result.status,
          data: result.data,
        } as AxiosResponse),
      );

    const tooLong = catalog.variantList({ q: "a".repeat(101) });
    expect(tooLong.data).toMatchObject({
      success: false,
      errorCode: "VALIDATION_FAILED",
      correlationId: expect.any(String),
    });
    expect(asApiError(tooLong)).toMatchObject({ status: 400, code: "VALIDATION_FAILED" });
    expect(asApiError(catalog.variantDetail("khong-ton-tai"))).toMatchObject({
      status: 404,
      code: "NOT_FOUND",
    });
  });

  it("answers availability (a customer's own SKUs) with a body the schema accepts", () => {
    const skus = ["CUP-PAPER-8OZ-WHT", "CUP-PET-500ML", "CUP-CUSTOM-LOGO"];
    expect(skuAvailabilitiesDtoSchema.safeParse(dataOf(catalog.availability(skus))).success).toBe(
      true,
    );
  });
});
