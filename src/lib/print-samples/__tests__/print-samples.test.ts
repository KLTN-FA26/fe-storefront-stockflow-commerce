import { afterEach, describe, expect, it, vi } from "vitest";

import { api } from "@/lib/api/client";

import {
  answerPrintSampleSkus,
  answerSummary,
  canAnswerRound,
  generalMediaOf,
  listedRounds,
  mediaLabel,
  printSampleDtoSchema,
  sampleAnswersInputSchema,
  skuAnswerMeta,
  waitingRoundCount,
} from "..";

afterEach(() => vi.restoreAllMocks());

const LINE_A = "11111111-1111-4111-8111-111111111111";
const LINE_B = "22222222-2222-4222-8222-222222222222";

const sample = (status = "WAITING", waitingRoundId: string | null = "r-2") =>
  printSampleDtoSchema.parse({
    productionOrderId: "po-1",
    status: "SAMPLE_PENDING",
    waitingRoundId,
    rounds: [
      { id: "r-1", roundNo: 1, status: "REPRINT_REQUESTED", skus: [] },
      {
        id: "r-2",
        roundNo: 2,
        status,
        pendingSkuCount: 2,
        media: [
          { id: "m-a", productionOrderLineId: LINE_A },
          { id: "m-general", productionOrderLineId: null },
        ],
        skus: [
          { productionOrderLineId: LINE_A, name: "Ly", sku: "CUP", media: [{ id: "m-a" }] },
          { productionOrderLineId: LINE_B, name: null, sku: "LID" },
        ],
      },
    ],
  });

describe("print-sample schemas (D137)", () => {
  it("reads a round leniently: omitted lists are empty, an unknown answer stays answered", () => {
    const parsed = sample();
    const round = parsed.rounds[1]!;
    expect(round.skus[1]!.media).toEqual([]);
    expect(round.skus[0]!.media[0]!.video).toBe(false);
    expect(skuAnswerMeta("SOMETHING_NEW")).toEqual({ label: "Đã trả lời", tone: "neutral" });
    expect(skuAnswerMeta(null)).toBeNull();
  });

  it("refuses a reprint without a note and a SKU named twice", () => {
    const reprint = sampleAnswersInputSchema.safeParse({
      answers: [{ productionOrderLineId: LINE_A, answer: "REPRINT_REQUESTED", note: "  " }],
    });
    expect(reprint.success).toBe(false);
    const twice = sampleAnswersInputSchema.safeParse({
      answers: [
        { productionOrderLineId: LINE_A, answer: "APPROVED", note: "" },
        { productionOrderLineId: LINE_A, answer: "APPROVED", note: "" },
      ],
    });
    expect(twice.success).toBe(false);
  });
});

describe("print-sample selectors", () => {
  it("treats the photos no SKU lists as general ('Ảnh chung')", () => {
    const round = sample().rounds[1]!;
    expect(generalMediaOf(round.media, round.skus).map((m) => m.id)).toEqual(["m-general"]);
  });

  it("summarises the answers chosen and counts the SKUs left waiting", () => {
    const round = sample().rounds[1]!;
    expect(answerSummary(round.skus, { [LINE_A]: "APPROVED" })).toEqual({
      approved: ["Ly"],
      reprint: [],
      untouched: 1,
    });
    expect(answerSummary(round.skus, { [LINE_B]: "REPRINT_REQUESTED" }).reprint).toEqual(["LID"]);
  });

  it("lists rounds newest first and marks the one waiting; the badge counts waiting production orders", () => {
    const rows = listedRounds([sample()]);
    expect(rows.map((row) => [row.round.id, row.waiting])).toEqual([
      ["r-2", true],
      ["r-1", false],
    ]);
    expect(waitingRoundCount([sample(), sample("APPROVED", null)])).toBe(1);
    expect(canAnswerRound(sample("APPROVED", "r-2"), sample().rounds[1]!)).toBe(true);
    expect(canAnswerRound(sample(), sample().rounds[0]!)).toBe(false);
  });

  it("lists every waiting round before any answered one, each with its order's number (K12)", () => {
    const answered = printSampleDtoSchema.parse({
      ...sample("APPROVED", null),
      productionOrderId: "po-0",
      salesOrderNumber: "SO-0001",
      rounds: [{ id: "r-0", roundNo: 1, status: "APPROVED", skus: [] }],
    });
    const waiting = printSampleDtoSchema.parse({
      ...sample(),
      productionOrderId: "po-2",
      salesOrderNumber: "SO-0002",
      rounds: [{ id: "r-9", roundNo: 1, status: "WAITING", skus: [] }],
      waitingRoundId: "r-9",
    });
    const rows = listedRounds([answered, sample(), waiting]);
    expect(rows.map((row) => row.round.id)).toEqual(["r-2", "r-9", "r-0", "r-1"]);
    expect(rows.find((row) => row.round.id === "r-9")?.orderNumber).toBe("SO-0002");
    expect(rows.find((row) => row.round.id === "r-2")?.orderNumber).toBeNull();
  });

  it("names a photo by what it shows, never by its file name (K12)", () => {
    expect(mediaLabel({ video: false }, 2, "Ly giấy 12oz")).toBe("Ảnh 2 · Ly giấy 12oz");
    expect(mediaLabel({ video: true }, 1, "Ly giấy 12oz")).toBe("Video 1 · Ly giấy 12oz");
  });
});

describe("answerPrintSampleSkus", () => {
  it("posts every answer at once, a note only with a reprint", async () => {
    const post = vi.spyOn(api, "post").mockResolvedValue({ data: sample() });
    await answerPrintSampleSkus("r-2", {
      answers: [
        { productionOrderLineId: LINE_A, answer: "APPROVED", note: "ignored" },
        { productionOrderLineId: LINE_B, answer: "REPRINT_REQUESTED", note: " Chữ to hơn " },
      ],
    });
    expect(post).toHaveBeenCalledWith("/customer/production-samples/r-2/answers", {
      answers: [
        { productionOrderLineId: LINE_A, answer: "APPROVED" },
        { productionOrderLineId: LINE_B, answer: "REPRINT_REQUESTED", note: "Chữ to hơn" },
      ],
    });
  });
});
