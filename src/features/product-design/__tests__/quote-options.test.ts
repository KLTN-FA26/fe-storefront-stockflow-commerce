import { describe, expect, it } from "vitest";

import { ApiError } from "@/lib/api/error";
import { seedMockAddresses } from "@/lib/api/mock-fixtures/customer-addresses";
import { resolveMockAsked } from "@/lib/api/mock-fixtures/design-quote-options";
import { settle } from "@/test/fake-backend";

import { projectSummaryDtoSchema } from "../project-dtos";
import { toProjectSummary } from "../project-mappers";
import { quoteOptionsDtoSchema } from "../quote-options-dto";
import {
  conflictsFromOptions,
  quotedAsAskedLink,
  withForeseenReasons,
} from "../quote-options-rules";
import { quoteConflictsDetailsSchema } from "../quote-options-schemas";
import { projectQuoteFieldErrorsOf, quoteFieldErrorsOf } from "../quote-request-errors";
import { currentQuoteRequest, visibleQuoteRequests } from "../quote-request-queries";
import { onLiveDeal, reservedQuoteDesignIds } from "../quote-request-rules";
import {
  projectQuoteRequestInputSchema,
  projectQuoteRequestDtoSchema,
} from "../quote-request-schemas";

import { ids } from "./fixtures";
import { projectSummaryDto } from "./project-fixtures";

import type { ProjectQuoteRequestRow } from "@/lib/api/mock-fixtures/design-rows";

const designId = ids.design;
const requestId = "5a1e0000-0000-4000-8000-000000000001";
const quoteId = "5a1e0000-0000-4000-8000-000000000002";
const options = (over: Record<string, unknown> = {}) =>
  quoteOptionsDtoSchema.parse({
    project: { id: ids.project, name: "Bộ ly", status: "ACTIVE" },
    deliveryAddress: {},
    openRequest: null,
    deals: [],
    designs: [{ designId, name: "Ly", status: "APPROVED", alreadyOn: [] }],
    ...over,
  });
const request = () =>
  projectQuoteRequestDtoSchema.parse({
    id: requestId,
    projectId: ids.project,
    projectName: "Bộ ly",
    version: 1,
    status: "OPEN",
    approvedCount: 1,
    lineCount: 1,
    requestedAt: "2026-12-03T01:00:00Z",
    lines: [{ designId, designName: "Ly", designStatus: "APPROVED", cartons: 10, alreadyOn: [] }],
  });
describe("BE quote-options and structured refusals", () => {
  it("parses nullable addresses, open requests, deals and each alreadyOn record", () => {
    const result = options({
      openRequest: request(),
      deliveryAddress: { id: seedMockAddresses("customer")[0]!.addressId, label: "12 Nguyễn Huệ" },
      deals: [
        {
          kind: "QUOTE",
          quoteId,
          quoteNumber: "QT-001",
          quoteVersion: 3,
          status: "DRAFT",
          mergeable: false,
        },
      ],
      designs: [
        {
          designId,
          name: "Ly",
          status: "APPROVED",
          customerSku: "SKU-LY",
          alreadyOn: [{ where: "QUOTE", quoteId, number: "QT-001", cartons: 50 }],
        },
      ],
    });
    expect(result.deals[0]?.quoteVersion).toBe(3);
    expect(result.designs[0]?.alreadyOn[0]?.cartons).toBe(50);
    expect(() => quoteOptionsDtoSchema.parse({ ...result, deals: [{ quoteId }] })).toThrow();
  });
  it("asks nothing when the same cartons are asked again, and omits ADD over the ceiling", () => {
    const result = options({ openRequest: request() });
    // BE QuoteRequestRules.askedAgain: equal cartons are no conflict.
    expect(conflictsFromOptions(result, { lines: [{ designId, cartons: 10 }] })).toEqual([]);
    expect(
      conflictsFromOptions(result, { lines: [{ designId, cartons: 12 }] })[0]?.choices,
    ).toEqual(["REPLACE", "ADD"]);
    expect(
      conflictsFromOptions(result, { lines: [{ designId, cartons: 1_000_000 }] })[0]?.choices,
    ).toEqual(["REPLACE"]);
  });
  it("offers SEPARATE for live quotes and supplements, but no question for a signed contract", () => {
    const result = options({
      designs: [
        {
          designId,
          name: "Ly",
          status: "APPROVED",
          alreadyOn: [
            { where: "QUOTE", quoteId, number: "QT-001", cartons: 20 },
            { where: "SUPPLEMENT", quoteId, number: "SO-001", cartons: 30 },
            { where: "SIGNED_CONTRACT", quoteId, number: "SO-002", cartons: 40 },
          ],
        },
      ],
    });
    expect(conflictsFromOptions(result, { lines: [{ designId, cartons: 5 }] })).toMatchObject([
      { where: "QUOTE", choices: ["SEPARATE"], reason: "USE_MERGE" },
      { where: "SUPPLEMENT", choices: ["SEPARATE"], reason: "USE_MERGE" },
    ]);
  });
  it("leaves out a design quoted with exactly these cartons, asking only when nothing else is left", () => {
    const quoted = { where: "QUOTE", quoteId, number: "QT-001", cartons: 20 };
    const otherId = "5a1e0000-0000-4000-8000-0000000000aa";
    const result = options({
      designs: [
        { designId, name: "Ly", status: "APPROVED", alreadyOn: [quoted] },
        { designId: otherId, name: "Nắp", status: "APPROVED", alreadyOn: [] },
      ],
    });
    // Audit round 2 Q12b: alone, the ask would be empty, so SEPARATE is the one choice.
    const alone = conflictsFromOptions(result, { lines: [{ designId, cartons: 20 }] });
    expect(alone).toMatchObject([
      {
        where: "QUOTE",
        quoteNumber: "QT-001",
        choices: ["SEPARATE"],
        reason: "ALREADY_QUOTED_AS_ASKED",
      },
    ]);
    expect(alone[0] && quotedAsAskedLink(alone[0])).toBe(quoteId);
    // With another design taken, the quoted one changes nothing and is simply left out.
    expect(
      conflictsFromOptions(result, {
        lines: [
          { designId, cartons: 20 },
          { designId: otherId, cartons: 5 },
        ],
      }),
    ).toEqual([]);
    // Other cartons are still a merge question (USE_MERGE).
    expect(conflictsFromOptions(result, { lines: [{ designId, cartons: 25 }] })).toMatchObject([
      { reason: "USE_MERGE" },
    ]);
  });
  it("links no quote the customer was never sent (no number)", () => {
    expect(
      quotedAsAskedLink({
        index: 0,
        designId,
        where: "QUOTE",
        quoteId,
        cartonsNow: 20,
        cartonsAsked: 20,
        choices: ["SEPARATE"],
        reason: "ALREADY_QUOTED_AS_ASKED",
      }),
    ).toBeNull();
  });
  it("parses 409 details without guessing optional requestId/quoteId/quoteNumber", () => {
    expect(
      quoteConflictsDetailsSchema.parse({
        conflicts: [
          {
            index: 0,
            designId,
            where: "REQUEST",
            cartonsNow: 10,
            cartonsAsked: 20,
            choices: ["REPLACE", "ADD"],
            reason: "SAME_ADDRESS_HAS_ONE_REQUEST",
          },
        ],
      }).conflicts[0]?.choices,
    ).toEqual(["REPLACE", "ADD"]);
    expect(
      quoteConflictsDetailsSchema.safeParse({ conflicts: [{ designId, choices: ["MERGE"] }] })
        .success,
    ).toBe(false);
  });
  it("maps line-choice, address and ADD quantity failures, including the batch prefix", () => {
    const error = new ApiError(400, "VALIDATION_FAILED", "invalid", [
      { field: "quoteRequest.lines[1].cartons", message: "Tối đa 1.000.000 thùng." },
      { field: "quoteRequest.lines[0].whenAlreadyAsked", message: "Chọn cách xử lý." },
      { field: "quoteRequest.deliveryAddressId", message: "Chọn lại địa chỉ." },
    ]);
    const fields = projectQuoteFieldErrorsOf(error);
    expect(fields?.cartons.get(1)).toBe("Tối đa 1.000.000 thùng.");
    expect(fields?.whenAlreadyAsked.get(0)).toBe("Chọn cách xử lý.");
    expect(quoteFieldErrorsOf(error)).toMatchObject({
      deliveryAddressId: "Chọn lại địa chỉ.",
      whenAlreadyAsked: "Chọn cách xử lý.",
    });
  });
  it("keeps address and allowed intent on the mutation input, and approvedCount on a summary", () => {
    expect(
      projectQuoteRequestInputSchema.parse({
        lines: [{ designId, cartons: 5, whenAlreadyAsked: "ADD" }],
        deliveryAddressId: seedMockAddresses("customer")[0]!.addressId,
      }).lines[0]?.whenAlreadyAsked,
    ).toBe("ADD");
    expect(
      toProjectSummary(projectSummaryDtoSchema.parse(projectSummaryDto({ approvedCount: 3 }))),
    ).toMatchObject({ approvedCount: 3 });
  });
  it("mock ADD sums the cartons and returns VALIDATION_FAILED over the maximum", () => {
    const row: ProjectQuoteRequestRow = {
      id: requestId,
      projectId: ids.project,
      status: "OPEN",
      version: 1,
      requestedAt: "2026-12-03T01:00:00Z",
      lines: [{ designId, cartons: 10 }],
      desiredDeliveryDate: null,
      closedAt: null,
      closedBy: null,
      closedOutcome: null,
    };
    expect(
      resolveMockAsked(row, [{ designId, cartons: 20, whenAlreadyAsked: "ADD" }]),
    ).toMatchObject({ lines: [{ cartons: 30 }] });
    const result = resolveMockAsked(row, [
      { designId, cartons: 1_000_000, whenAlreadyAsked: "ADD" },
    ]);
    if (!("refused" in result)) throw new Error("Expected quantity refusal");
    expect(() => settle(result.refused)).toThrow(ApiError);
    expect(result.refused).toMatchObject({
      status: 400,
      data: { errorCode: "VALIDATION_FAILED", fieldErrors: [{ field: "lines[0].cartons" }] },
    });
  });
});

it("shows active requests before their history", () => {
  const open = request();
  const closed = { ...request(), id: quoteId, status: "CLOSED" as const };
  expect(visibleQuoteRequests([closed, open])).toEqual([open, closed]);
  expect(visibleQuoteRequests([closed, { ...closed, id: ids.project }])).length(2);
  expect(visibleQuoteRequests(undefined)).toEqual([]);
});

it("keeps a quote visible ahead of withdrawn history", () => {
  const quoted = { ...request(), status: "CLOSED" as const, closedOutcome: "QUOTED", quoteId };
  const withdrawn = {
    ...request(),
    id: ids.project,
    status: "CLOSED" as const,
    closedOutcome: "WITHDRAWN",
  };
  expect(visibleQuoteRequests([withdrawn, quoted])).toEqual([quoted, withdrawn]);
  expect(currentQuoteRequest([withdrawn, quoted])).toEqual(quoted);
  expect(reservedQuoteDesignIds([request()]).has(designId)).toBe(true);
  expect(reservedQuoteDesignIds([withdrawn]).has(designId)).toBe(false);
});

describe("reservedQuoteDesignIds: an answered request holds its designs only while its deal is live", () => {
  const answered = (alreadyOn?: { where: string; cartons: number }[], outcome = "QUOTED") => {
    const base = request();
    return {
      ...base,
      status: "CLOSED" as const,
      closedOutcome: outcome,
      quoteId,
      lines: base.lines.map((line) => ({ ...line, alreadyOn })),
    };
  };
  it("holds a design still on a quote, an unsigned order or a merge ask", () => {
    for (const where of ["QUOTE", "SUPPLEMENT", "MERGE_ASK"]) {
      expect(reservedQuoteDesignIds([answered([{ where, cartons: 10 }])]).has(designId)).toBe(true);
    }
    expect(
      reservedQuoteDesignIds([answered([{ where: "QUOTE", cartons: 10 }], "MERGED")]).has(designId),
    ).toBe(true);
  });
  it("frees a design whose quote became a signed contract: asking again is a reorder", () => {
    const signed = answered([{ where: "SIGNED_CONTRACT", cartons: 20 }]);
    expect(reservedQuoteDesignIds([signed]).has(designId)).toBe(false);
    expect(onLiveDeal(signed.lines[0]!.alreadyOn)).toBe(false);
  });
  it("frees a design whose quote expired or was declined: the BE names it nowhere", () => {
    expect(reservedQuoteDesignIds([answered([])]).has(designId)).toBe(false);
  });
  it("still holds it when the BE sends no alreadyOn at all", () => {
    expect(reservedQuoteDesignIds([answered(undefined)]).has(designId)).toBe(true);
  });
});

describe("withForeseenReasons: BE's null reason reads as the forecast's (no hint flicker)", () => {
  const conflict = (where: string, reason: string | null) => ({
    index: 0,
    designId: ids.design,
    where,
    cartonsNow: 5,
    cartonsAsked: 8,
    choices: ["REPLACE" as const, "ADD" as const],
    reason,
  });
  it("names a null reason by its case and keeps a reason BE named", () => {
    expect(
      withForeseenReasons([conflict("REQUEST", null), conflict("QUOTE", null)], false).map(
        (c) => c.reason,
      ),
    ).toEqual(["SAME_ADDRESS_HAS_ONE_REQUEST", "USE_MERGE"]);
    expect(withForeseenReasons([conflict("REQUEST", null)], true)[0]?.reason).toBe("MERGE");
    expect(
      withForeseenReasons([conflict("QUOTE", "ALREADY_QUOTED_AS_ASKED")], false)[0]?.reason,
    ).toBe("ALREADY_QUOTED_AS_ASKED");
  });
});

it("asks REPLACE/ADD up front for MERGE_ASK, preferring its cartons over the live quote", async () => {
  const { mergeConflictsFromOptions } = await import("../quote-options-rules");
  const parsed = options({
    designs: [
      {
        designId,
        name: "Ly",
        status: "APPROVED",
        alreadyOn: [
          { where: "QUOTE", quoteId, cartons: 100 },
          { where: "MERGE_ASK", requestId, quoteId, cartons: 10, extra: true },
        ],
      },
    ],
  });
  const deal = {
    kind: "QUOTE",
    quoteId,
    quoteVersion: 2,
    status: "DRAFT",
    mergeable: true,
    pendingMergeAsk: requestId,
  };
  expect(
    mergeConflictsFromOptions(parsed, { lines: [{ designId, cartons: 10 }] }, deal),
  ).toMatchObject([{ where: "MERGE_ASK", requestId, cartonsNow: 10, choices: ["REPLACE", "ADD"] }]);
  expect(
    mergeConflictsFromOptions(parsed, { lines: [{ designId, cartons: 1000000 }] }, deal)[0]
      ?.choices,
  ).toEqual(["REPLACE"]);
});
