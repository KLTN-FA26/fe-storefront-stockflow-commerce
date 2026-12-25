import { describe, expect, it } from "vitest";
import { printSampleDtoSchema, sampleRoundDtoSchema } from "../schemas";
import { canAnswerRound, sampleRoundStatusMeta } from "../selectors";

describe("NEEDS_MEDIA round", () => {
  it("reads a new state leniently and offers no answer", () => {
    const round = sampleRoundDtoSchema.parse({
      id: "round",
      roundNo: 1,
      status: "NEEDS_MEDIA",
      futureField: true,
    });
    const sample = printSampleDtoSchema.parse({
      productionOrderId: "production",
      status: "SAMPLE_PENDING",
      waitingRoundId: "round",
      rounds: [round],
    });
    expect(sampleRoundStatusMeta(round.status)).toMatchObject({
      label: "Chúng tôi đang chụp ảnh mẫu",
      tone: "info",
    });
    expect(canAnswerRound(sample, round)).toBe(false);
  });
});
