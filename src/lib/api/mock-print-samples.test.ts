import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  answerPrintSampleSkus,
  getMyPrintSampleRound,
  getSampleMediaLink,
  listAwaitingPrintSamples,
  listMyPrintSamples,
} from "@/lib/print-samples";
import { signIn, signOut } from "@/test/render";

import { api } from "./client";
import { activateMockAdapter } from "./mock-adapter";
import { MOCK_SAMPLE_ROUND_IDS } from "./mock-fixtures/print-samples";

activateMockAdapter();

beforeEach(() => {
  signIn();
  // Above the 5 % chance of the mock's random 500.
  vi.spyOn(Math, "random").mockReturnValue(0.5);
});
afterEach(() => {
  signOut();
  vi.restoreAllMocks();
});

const lines = async (roundId: string) =>
  (await getMyPrintSampleRound(roundId)).rounds
    .find((round) => round.id === roundId)!
    .skus.map((sku) => sku.productionOrderLineId);

describe("mock print samples (BE CustomerProductionSampleController, D137)", () => {
  it("pages the production orders waiting first, each SKU with its own photos", async () => {
    const page = await listMyPrintSamples({ page: 1, size: 10 });
    expect(page.page).toBe(1);
    expect(page.items[0]?.waitingRoundId).toBeTruthy();
    expect(page.items.at(-1)?.waitingRoundId).toBeNull();
    const waiting = page.items[0]!.rounds.find((r) => r.id === MOCK_SAMPLE_ROUND_IDS.waiting)!;
    expect(waiting.status).toBe("WAITING");
    expect(waiting.skus[0]!.media.length).toBeGreaterThan(0);
    expect((await listAwaitingPrintSamples()).every((s) => s.waitingRoundId)).toBe(true);
  });

  it("waits for no answer while a round has no photo, and keeps where its files lie to itself", async () => {
    const sample = await getMyPrintSampleRound(MOCK_SAMPLE_ROUND_IDS.printing);
    expect(sample.rounds[0]!.status).toBe("NEEDS_MEDIA");
    expect(sample.waitingRoundId).toBeNull();
    const all = await api.get("/customer/production-samples/rounds", {
      params: { page: 0, size: 10 },
    });
    expect(JSON.stringify(all.data)).not.toMatch(/"file"/);
  });

  it("gives a photo of the round a link, and refuses one of another round", async () => {
    const round = (await getMyPrintSampleRound(MOCK_SAMPLE_ROUND_IDS.waiting)).rounds[1]!;
    await expect(getSampleMediaLink(round.id, round.media[0]!.id)).resolves.toMatch(/^\//);
    await expect(
      getSampleMediaLink(MOCK_SAMPLE_ROUND_IDS.approved, round.media[0]!.id),
    ).rejects.toMatchObject({ status: 404, code: "SAMPLE_ROUND_NOT_FOUND" });
  });

  it("answers per SKU: a reprint needs a note, each SKU once, the round closes when all are answered", async () => {
    const roundId = MOCK_SAMPLE_ROUND_IDS.waiting;
    const [cup, lid] = await lines(roundId);
    const after = await answerPrintSampleSkus(roundId, {
      answers: [{ productionOrderLineId: cup!, answer: "APPROVED", note: "" }],
    });
    const round = after.rounds.find((r) => r.id === roundId)!;
    expect(round.status).toBe("WAITING");
    expect(round.pendingSkuCount).toBe(1);
    await expect(
      answerPrintSampleSkus(roundId, {
        answers: [{ productionOrderLineId: cup!, answer: "APPROVED", note: "" }],
      }),
    ).rejects.toMatchObject({ status: 409, code: "SAMPLE_ROUND_ANSWERED" });
    const done = await answerPrintSampleSkus(roundId, {
      answers: [{ productionOrderLineId: lid!, answer: "REPRINT_REQUESTED", note: "Logo đậm hơn" }],
    });
    expect(done.rounds.find((r) => r.id === roundId)!.status).toBe("REPRINT_REQUESTED");
    expect(done.waitingRoundId).toBeNull();
  });

  it("closes the legacy round on its general photos and starts printing once all are approved", async () => {
    const roundId = MOCK_SAMPLE_ROUND_IDS.legacy;
    const [bag] = await lines(roundId);
    const done = await answerPrintSampleSkus(roundId, {
      answers: [{ productionOrderLineId: bag!, answer: "APPROVED", note: "" }],
    });
    expect(done.status).toBe("IN_PRODUCTION");
    expect(done.rounds[0]!.status).toBe("APPROVED");
  });
});
