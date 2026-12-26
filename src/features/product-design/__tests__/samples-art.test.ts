import { describe, expect, it } from "vitest";

import { canonicalJson, sha256Hex } from "../engine";
import { ART_IDS, ART_RATIO, readArt, readArts } from "../samples/art";
import { ART_MARK } from "../samples/art-marks";
import { samplesFor } from "../samples/offered";
import { coloursOf, narrowed, PALETTES, SLOT_INKS, type Palette } from "../samples/palettes";
import { SAMPLE_IDS, sampleOf } from "../samples/samples";
import { settingOf } from "./samples-harness";

/** What the design library takes for one drawing. */
const MOST_CHARACTERS = 60_000;

describe.each(ART_IDS)("the drawing %s", (id) => {
  it("is kept under its own key, as the library would keep it", async () => {
    const { key, drawing } = await readArt(id);
    const { width, height, shapes } = drawing;
    const bytes = new TextEncoder().encode(canonicalJson({ width, height, shapes }));
    expect(await sha256Hex(bytes)).toBe(key);
    expect(key.slice(0, 8)).toBe(ART_MARK[id]);
    expect(shapes.reduce((sum, { d }) => sum + d.length, 0)).toBeLessThanOrEqual(MOST_CHARACTERS);
  });

  it("is as high to its width as the samples take it to be, with an ink for every slot", async () => {
    const { drawing, slots } = await readArt(id);
    expect(ART_RATIO[id]).toBeCloseTo(drawing.height / drawing.width, 3);
    expect(SLOT_INKS[id]).toHaveLength(slots);
  });
});

it("reads a drawing once, however often it is asked for", async () => {
  expect(readArt("waves")).toBe(readArt("waves"));
  const book = await readArts(["waves", "waves", "plaque"]);
  expect([...book.keys()]).toEqual(["waves", "plaque"]);
});

describe("palettes", () => {
  const four: Palette = { A: "#C8472F", B: "#27406B", C: "#E7A33A", D: "#1F5B49" };

  it("give up the second deep colour first, then the light one, then all but the deep one", () => {
    const counts = narrowed(four).map((palette) => new Set(Object.values(palette)).size);
    expect(counts).toEqual([4, 3, 2, 1]);
    expect(narrowed(four).every(({ B }) => B === four.B)).toBe(true);
  });

  it("keep what lies on the red paper apart from it, however few colours there are", () => {
    for (const palette of narrowed(four)) {
      const [ground, ...on] = coloursOf("new-year-red", palette);
      expect(on).not.toContain(ground);
    }
  });

  it("have a name each", () => {
    expect(new Set(PALETTES.map(({ name }) => name)).size).toBe(PALETTES.length);
  });
});

describe("the samples offered", () => {
  it("have a name each", () => {
    const names = SAMPLE_IDS.map((id) => sampleOf(id).name);
    expect(new Set(names).size).toBe(names.length);
  });

  it("are not twice the same drawing on brown paper, where they differ in colours alone", () => {
    const ids = samplesFor(settingOf("a brown bowl, all round").setting).map(({ id }) => id);
    expect(ids).toContain("cut-paper");
    expect(ids).not.toContain("blue-ware");
  });

  it("are not in one ink either, and then the one on the design stands for both", () => {
    const { setting } = settingOf("a paper cup, all round", true);
    const ids = (onDesign?: string) => samplesFor(setting, onDesign).map(({ id }) => id);
    expect(ids()).toContain("cut-paper");
    expect(ids()).not.toContain("blue-ware");
    expect(ids("blue-ware")).toEqual(ids().with(ids().indexOf("cut-paper"), "blue-ware"));
    expect(ids("meadow")).toEqual(ids());
  });
});
