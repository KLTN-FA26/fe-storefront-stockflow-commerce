import { describe, expect, it } from "vitest";

import { printSampleDtoSchema } from "@/lib/print-samples";

import { hasReason, nextToJudge, toggleReason } from "../answer-form";
import { answeredOn, needsCode, photosOf, reprintNote, sampleEntries, windowsOf } from "../samples";
import { CUP, LID, OLD_ROUND_ID, ROUND_ID, beSample, waitingRound } from "./fixtures";

const read = (sample: unknown) => printSampleDtoSchema.parse(sample);
const sample = read(beSample());
const [old, current] = [sample.rounds[0]!, sample.rounds[1]!];

describe("sampleEntries", () => {
  it("lists a production order once, at the round it waits on, and what waits apart", () => {
    const answered = read(beSample(waitingRound({ status: "APPROVED" }), null));
    const { waiting, settled } = sampleEntries([answered, sample]);
    expect(waiting.map((entry) => entry.round.id)).toEqual([ROUND_ID]);
    expect(settled.map((entry) => entry.round.roundNo)).toEqual([2]);
  });

  it("leaves out a production order that has no round", () => {
    const { waiting, settled } = sampleEntries([read({ ...beSample(), rounds: [] })]);
    expect([...waiting, ...settled]).toEqual([]);
  });
});

describe("what a round shows and says", () => {
  it("names the photos of a SKU and the general ones apart (K12)", () => {
    const { own, general } = photosOf(current, current.skus[0]);
    expect(own.map((photo) => photo.label)).toEqual([
      "Ảnh 1 · Ly giấy 12oz",
      "Ảnh 2 · Ly giấy 12oz",
      "Video 3 · Ly giấy 12oz",
    ]);
    expect(general.map((photo) => photo.label)).toEqual(["Ảnh 1 · Ảnh chung"]);
  });

  it("shows one still photo of each of its goods in the list, never a video", () => {
    const windows = windowsOf(current, 3);
    expect(windows.map(({ key }) => key)).toEqual([CUP, LID]);
    expect(windows.every(({ media }) => media && !media.video)).toBe(true);
  });

  it("shows as many photos of the only goods as there is room for, the bare goods while there is none", () => {
    const [cup] = [current.skus[0]!];
    const ofOne = windowsOf({ ...current, skus: [cup] }, 2);
    expect(ofOne).toHaveLength(2);
    expect(new Set(ofOne.map(({ key }) => key)).size).toBe(2);
    const bare = windowsOf({ ...current, media: [], skus: [{ ...cup, media: [] }] }, 2);
    expect(bare).toEqual([{ key: "0", said: [cup.name, cup.sku], media: undefined }]);
  });

  it("takes the note of the SKU sent back, else the note of the whole round", () => {
    expect(reprintNote(old)).toBe("Màu nhạt");
    expect(reprintNote({ ...old, skus: [], customerNote: " Đậm hơn " })).toBe("Đậm hơn");
    expect(reprintNote(current)).toBeNull();
  });

  it("dates an answer by the last SKU answered", () => {
    const skus = current.skus.map((sku, index) => ({
      ...sku,
      answeredAt: `2026-12-0${5 - index}T03:00:00Z`,
    }));
    expect(answeredOn({ ...current, skus })).toBe("2026-12-05T03:00:00Z");
    expect(answeredOn(current)).toBeNull();
  });

  it("shows a code only to tell goods of one name apart", () => {
    const [cup, lid] = [current.skus[0]!, current.skus[1]!];
    expect(needsCode(current, cup)).toBe(false);
    expect(needsCode({ ...current, skus: [cup, { ...lid, name: cup.name }] }, cup)).toBe(true);
  });
});

describe("going through the SKUs of a round", () => {
  it("goes to the next one without an answer, around the end, and stops when none is left", () => {
    expect(nextToJudge(current.skus, {}, CUP)).toBe(LID);
    expect(nextToJudge(current.skus, {}, LID)).toBe(CUP);
    expect(nextToJudge(current.skus, { [CUP]: "APPROVED" }, LID)).toBeNull();
    expect(nextToJudge(old.skus, {})).toBeNull();
    expect(old.id).toBe(OLD_ROUND_ID);
  });
});

describe("the reasons of a reprint", () => {
  it("starts a line for each reason and takes back one nothing was written after", () => {
    const one = toggleReason("", "Màu chưa đúng");
    expect(one).toBe("Màu chưa đúng: ");
    const two = toggleReason(`${one}đỏ nhạt`, "Hình bị lệch");
    expect(two).toBe("Màu chưa đúng: đỏ nhạt\nHình bị lệch: ");
    expect(hasReason(two, "Hình bị lệch")).toBe(true);
    expect(toggleReason(two, "Hình bị lệch")).toBe("Màu chưa đúng: đỏ nhạt");
    // What the customer wrote is never thrown away by a press of a button.
    expect(toggleReason(two, "Màu chưa đúng")).toBe(two);
  });
});
