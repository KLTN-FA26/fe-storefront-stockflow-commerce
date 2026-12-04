import { describe, expect, it } from "vitest";

import {
  isShippingFeePriced,
  quoteShippingFeeDetailDtoSchema,
  shippingFeeDetailFigures,
} from "./quote-shipping-fee";

const road = {
  revision: 1,
  sent: true,
  policyId: "5a1e5f00-0000-4000-8000-000000000001",
  policyVersionNo: 3,
  status: "ROAD",
  km: 32.5,
  bandCode: "B2",
  bandChosenByHand: false,
  batches: [
    {
      batchNo: 1,
      volumeM3: 1.8,
      dropFee: 300000,
      volumeFee: 270000,
      extraKmFee: 0,
      subtotal: 570000,
      minimumApplied: false,
      fee: 570000,
    },
  ],
  distanceFee: 570000,
  shippingFee: 570000,
  computedAt: "2026-12-03T02:00:00Z",
};

describe("quoteShippingFeeDetailDtoSchema (BE QuoteResponse.ShippingFeeDetail)", () => {
  it("reads a road-priced detail as the BE sends it", () => {
    const detail = quoteShippingFeeDetailDtoSchema.parse(road);
    expect(detail.status).toBe("ROAD");
    expect(detail.batches[0]?.fee).toBe(570000);
    expect(detail.unmeasuredSkus).toBeUndefined();
  });

  it("reads a status newer than this FE as UNKNOWN, and a not-priced detail without figures", () => {
    expect(quoteShippingFeeDetailDtoSchema.parse({ ...road, status: "BY_AIR" }).status).toBe(
      "UNKNOWN",
    );
    const bare = quoteShippingFeeDetailDtoSchema.parse({
      revision: 1,
      sent: true,
      policyVersionNo: 3,
      status: "NO_ORIGIN",
      bandChosenByHand: false,
    });
    expect(bare.batches).toEqual([]);
    expect(isShippingFeePriced(bare.status)).toBe(false);
  });

  it("reads the unmeasured SKUs of an INCOMPLETE detail as not priced", () => {
    const detail = quoteShippingFeeDetailDtoSchema.parse({
      ...road,
      status: "INCOMPLETE",
      unmeasuredSkus: ["SKU-A", " "],
    });
    expect(detail.status).toBe("INCOMPLETE");
    expect(isShippingFeePriced(detail.status)).toBe(false);
    expect(shippingFeeDetailFigures(detail).unmeasuredSkus).toEqual(["SKU-A"]);
  });
});

describe("shippingFeeDetailFigures", () => {
  it("binds to the quote's shipping fee, and says when Sales set another figure than the policy's", () => {
    const same = quoteShippingFeeDetailDtoSchema.parse(road);
    expect(shippingFeeDetailFigures(same)).toMatchObject({ total: 570000, adjusted: false });
    const other = quoteShippingFeeDetailDtoSchema.parse({ ...road, shippingFee: 600000 });
    expect(shippingFeeDetailFigures(other)).toMatchObject({ total: 600000, adjusted: true });
  });

  it("falls back to the policy's sum when the BE sent no shipping fee", () => {
    const { shippingFee: _dropped, ...rest } = road;
    const detail = quoteShippingFeeDetailDtoSchema.parse(rest);
    expect(shippingFeeDetailFigures(detail)).toMatchObject({ total: 570000, adjusted: false });
  });
});

describe("a fee made of the lines' surcharges (item 11)", () => {
  const charged = {
    ...road,
    batches: road.batches.map((batch) => ({ ...batch, chargedFee: 570400 })),
    shippingFee: 570400,
    roundingDifference: 400,
  };

  it("says what rounding up per carton adds, and is not a fee Sales typed", () => {
    const detail = quoteShippingFeeDetailDtoSchema.parse(charged);
    expect(detail.batches[0]?.chargedFee).toBe(570400);
    expect(shippingFeeDetailFigures(detail)).toMatchObject({
      total: 570400,
      charged: true,
      roundingUp: 400,
      adjusted: false,
    });
  });

  it("names no rounding when there is none, or when a batch has no charged fee", () => {
    const even = quoteShippingFeeDetailDtoSchema.parse({ ...charged, roundingDifference: 0 });
    expect(shippingFeeDetailFigures(even).roundingUp).toBeNull();
    const typed = quoteShippingFeeDetailDtoSchema.parse({ ...road, shippingFee: 600000 });
    expect(shippingFeeDetailFigures(typed)).toMatchObject({ charged: false, roundingUp: null });
  });
});
