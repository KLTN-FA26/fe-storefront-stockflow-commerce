import { describe, expect, it } from "vitest";

import { quoteOptionsDtoSchema } from "../quote-options-dto";
import { dealTargetId, mergeConflictsFromOptions, mergeableDealOf } from "../quote-options-rules";
import { quoteConflictsDetailsSchema } from "../quote-options-schemas";

const projectId = "11111111-1111-4111-8111-111111111111";
const designId = "22222222-2222-4222-8222-222222222222";
const baseQuoteId = "33333333-3333-4333-8333-333333333333";

describe("backend merge fields", () => {
  it("matches a supplement by its base id and never offers an unrelated null target", () => {
    const result = quoteOptionsDtoSchema.parse({
      project: { id: projectId, name: "Bộ ly", status: "ACTIVE" },
      deliveryAddress: {},
      deals: [
        {
          kind: "SUPPLEMENT",
          quoteId: null,
          baseQuoteId,
          quoteVersion: 8,
          status: "CONVERTED",
          mergeable: true,
        },
      ],
      designs: [],
    });
    expect(mergeableDealOf(result.deals, baseQuoteId)).toBe(result.deals[0]);
    expect(mergeableDealOf(result.deals, null)).toBeNull();
    expect(mergeableDealOf(result.deals, undefined)).toBeNull();
  });
  it("offers a supplement with no quoteId using its base id", () => {
    const result = quoteOptionsDtoSchema.parse({
      project: { id: projectId, name: "Bộ ly", status: "ACTIVE" },
      deliveryAddress: {},
      deals: [
        {
          kind: "SUPPLEMENT",
          quoteId: null,
          baseQuoteId,
          quoteVersion: 8,
          status: "CONVERTED",
          mergeable: true,
        },
      ],
      designs: [],
    });
    expect(result.deals[0] && dealTargetId(result.deals[0])).toBe(baseQuoteId);
  });
  it("matches designs already on a supplement by baseQuoteId", () => {
    const result = quoteOptionsDtoSchema.parse({
      project: { id: projectId, name: "Bộ ly", status: "ACTIVE" },
      deliveryAddress: {},
      deals: [
        {
          kind: "SUPPLEMENT",
          quoteId: null,
          baseQuoteId,
          quoteVersion: 8,
          status: "CONVERTED",
          mergeable: true,
        },
      ],
      designs: [
        {
          designId,
          name: "Ly",
          status: "APPROVED",
          alreadyOn: [{ where: "SUPPLEMENT", baseQuoteId, cartons: 20 }],
        },
      ],
    });
    const deal = result.deals[0];
    if (!deal) throw Error("fixture");
    expect(
      mergeConflictsFromOptions(result, { lines: [{ designId, cartons: 5 }] }, deal),
    ).toMatchObject([{ index: 0, cartonsNow: 20, cartonsAsked: 5, choices: ["REPLACE", "ADD"] }]);
  });
  it("parses the unified conflict including server choices and reason", () => {
    const conflict = {
      index: 0,
      designId,
      designName: "Ly",
      where: "SUPPLEMENT",
      baseQuoteId,
      cartonsNow: 20,
      cartonsAsked: 5,
      choices: ["SEPARATE"],
      reason: "USE_MERGE",
    };
    expect(quoteConflictsDetailsSchema.parse({ conflicts: [conflict] }).conflicts[0]).toEqual(
      conflict,
    );
  });
  it("refuses the retired cartons-only merge conflict", () => {
    expect(
      quoteConflictsDetailsSchema.safeParse({
        conflicts: [{ index: 0, designId, where: "QUOTE", cartons: 20 }],
      }).success,
    ).toBe(false);
  });
});
