import { describe, expect, it, vi } from "vitest";

import { sampleDrawingOf } from "@/lib/api/mock-fixtures/library-samples";

import { canonicalJson, sha256Hex, slotCount } from "../engine";
import { ratioOf, readArts, type Art } from "../samples/art";
import { labelsOf } from "../samples/labels";
import { artOf } from "../samples/layout";
import { samplesFor } from "../samples/offered";
import { coloursOf, narrowed, onGround, PALETTES, type Palette } from "../samples/palettes";
import { samplesOf } from "../samples/samples";
import { sampleDrawingSchema, sampleListDtoSchema } from "../schemas-sample";
import { SAMPLES, sampleNamed, settingOf } from "./samples-harness";

const fromLibrary = async (key: string) => sampleDrawingSchema.parse(await sampleDrawingOf(key));
const ARTS = new Map(SAMPLES.flatMap(artOf).map((art) => [art.key, art]));
const book = await readArts(ARTS.values(), fromLibrary);

describe.each([...ARTS.values()])("the drawing $name", (art) => {
  it("is kept under its own key, as high as said, with an ink for every colour", async () => {
    const { drawing } = book.get(art.key)!;
    const { width, height, shapes } = drawing;
    const bytes = new TextEncoder().encode(canonicalJson({ width, height, shapes }));
    expect(await sha256Hex(bytes)).toBe(art.key);
    expect(art.ratio).toBeCloseTo(height / width, 3);
    expect(art.inks).toHaveLength(slotCount(drawing));
  });
});

describe("reading drawings", () => {
  const strange: Art = { key: "e".repeat(64), name: "Lạ", ratio: 1, inks: ["A"] };
  const square = { d: "M 1000 0 L 1000 1000 L 0 1000 L 0 0 Z", slot: 0, rule: "nonzero" } as const;
  const drawn = (key: string, d: string = square.d) => ({
    key,
    width: 1000,
    height: 1000,
    shapes: [{ ...square, d }],
  });

  it("fetches one once, but again after it could not be", async () => {
    const fetch = vi.fn(async (key: string) => drawn(key));
    fetch.mockRejectedValueOnce(new Error("offline"));
    await expect(readArts([strange, strange], fetch)).rejects.toThrow("offline");
    await readArts([strange, strange], fetch);
    await readArts([strange], fetch);
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("asks nobody for a label", async () => {
    const fetch = vi.fn(fromLibrary);
    const labels = [...labelsOf("ROUND", ["PAPER", "B"]), ...labelsOf("PLAQUE", ["A", "C"])];
    const read = await readArts(labels, fetch);
    expect([...read.values()].map(({ drawing }) => drawing.name)).toEqual(
      labels.map(({ name }) => name),
    );
    expect(fetch).not.toHaveBeenCalled();
  });

  it("knows a drawing whose first colour covers all of it", async () => {
    const isGround = async (key: string, d?: string) => {
      const art = { ...strange, key: key.repeat(64) };
      const read = await readArts([art], async () => drawn(art.key, d));
      return read.get(art.key)!.isGround;
    };
    expect(await isGround("a")).toBe(true);
    expect(await isGround("b", "M 0 0 L 1000 1000 L 0 1000 Z")).toBe(false);
    expect(await isGround("c", "M 0 0 C 1000 0 1000 1000 0 1000 Z")).toBe(false);
    const grounds = [...book.values()].filter((one) => one.isGround);
    expect(grounds.map(({ drawing }) => drawing.name)).toEqual(["Tết đỏ"]);
  });

  it("takes a ratio for the plain one its rounded sides came from", () => {
    expect(ratioOf({ width: 769.2, height: 1000 })).toBe(1.3);
    expect(ratioOf({ width: 1000, height: 508.5 })).toBe(0.5085);
    expect(ratioOf({ width: 1000, height: 1000 })).toBe(1);
  });
});

describe("palettes", () => {
  const four: Palette = { A: "#C8472F", B: "#27406B", C: "#E7A33A", D: "#1F5B49" };

  it("give up the second deep colour first, then the light one, then all but the deep one", () => {
    const counts = narrowed(four).map((palette) => new Set(Object.values(palette)).size);
    expect(counts).toEqual([4, 3, 2, 1]);
    expect(narrowed(four).every(({ B }) => B === four.B)).toBe(true);
  });

  it("keep what lies on a ground of one colour apart from it, however few colours there are", () => {
    for (const palette of narrowed(four)) {
      const [ground, ...on] = onGround(coloursOf(["A", "PAPER", "C"], palette));
      expect(on).not.toContain(ground);
    }
  });

  it("have a name each", () => {
    expect(new Set(PALETTES.map(({ name }) => name)).size).toBe(PALETTES.length);
  });
});

describe("the samples offered", () => {
  const { setting } = settingOf("a paper cup, all round");
  const names = (samples = SAMPLES) => samplesFor(samples, setting).map(({ name }) => name);

  it("are not twice the same drawing on brown paper, where they differ in colours alone", () => {
    const { setting: bowl } = settingOf("a brown bowl, all round");
    const offered = samplesFor(SAMPLES, bowl).map(({ name }) => name);
    expect(offered).toContain("Cắt giấy");
    expect(offered).not.toContain("Men lam");
  });

  it("are not in one ink either, and then the one on the design stands for both", () => {
    const { setting: one } = settingOf("a paper cup, all round", true);
    const offered = (onDesign?: string) =>
      samplesFor(SAMPLES, one, onDesign && sampleNamed(onDesign).id).map(({ name }) => name);
    expect(offered()).toContain("Cắt giấy");
    expect(offered()).not.toContain("Men lam");
    expect(offered("Men lam")).toEqual(offered().with(offered().indexOf("Cắt giấy"), "Men lam"));
    expect(offered("Đồng hoa")).toEqual(offered());
  });

  it("stand in the order staff gave this kind of product, by name where that is the same", () => {
    const [first, second, third] = SAMPLES.filter(({ places }) => places.cup !== undefined);
    const at = (sample: typeof first, cup?: number) => ({
      ...sample!,
      places: cup === undefined ? { box: 1 } : { cup },
    });
    const offered = names([at(first, 7), at(second, 7), at(third, 0), at(first)]);
    const tied = [first!.name, second!.name].sort((a, b) => a.localeCompare(b, "vi"));
    expect(offered).toEqual([third!.name, ...tied]);
  });

  it("are the same objects when the library is read again, and leave out what cannot be read", () => {
    const { items } = sampleListDtoSchema.parse({
      items: [
        { id: "strange", layout: "SPIRAL" },
        {
          id: "bare",
          name: "Thiếu nền",
          layout: "LABEL",
          placements: { CUP: 1 },
          colours: { A: "#111111", B: "#111111", C: "#111111", D: "#111111" },
          face: "sans",
          nameInk: "B",
          lineInk: "B",
          spaced: false,
          saySmall: false,
          pieces: [],
        },
        {
          id: "words",
          name: "Chỉ có chữ",
          layout: "WORDS",
          placements: { CUP: 1, BAG: null },
          colours: { A: "#111111", B: "#111111", C: "#111111", D: "#111111" },
          face: "sans",
          nameInk: "B",
          lineInk: "B",
          spaced: false,
          saySmall: false,
          pieces: [],
        },
      ],
    });
    const read = samplesOf(items);
    expect(read.map(({ name, places }) => [name, places])).toEqual([["Chỉ có chữ", { cup: 1 }]]);
    expect(samplesOf([...items])[0]).toBe(read[0]);
  });
});
