import { describe, expect, it } from "vitest";

import { sampleOfOrder } from "../order-sample";

import type { PrintSample } from "@/lib/print-samples";

const photo = (id: string, video = false) => ({ id, video, contentType: "image/jpeg" });
const round = (roundNo: number, over: Record<string, unknown> = {}) => ({
  id: `round-${roundNo}`,
  roundNo,
  status: "APPROVED",
  openedAt: `2026-12-1${roundNo}T03:00:00Z`,
  answeredAt: null,
  media: [],
  skus: [],
  ...over,
});
const samples = (...rounds: unknown[]) =>
  [{ salesOrderId: "AB-1", rounds }] as unknown as readonly PrintSample[];

describe("the print sample of an order", () => {
  it("is its latest round, with the last answer's day and the first photo that is no film", () => {
    const latest = round(2, {
      skus: [
        { answeredAt: "2026-12-13T03:00:00Z", media: [photo("film", true)] },
        { answeredAt: "2026-12-14T03:00:00Z", media: [photo("cup")] },
      ],
    });
    expect(sampleOfOrder(samples(round(1), latest), "ab-1")).toMatchObject({
      round: { id: "round-2" },
      approved: { on: "2026-12-14T03:00:00Z", photo: { id: "cup" } },
    });
  });

  it("is not called approved while it waits, nor taken from another order", () => {
    const waiting = samples(round(1, { status: "SENT" }));
    expect(sampleOfOrder(waiting, "ab-1")?.approved).toBeNull();
    expect(sampleOfOrder(waiting, "ab-2")).toBeNull();
  });
});
