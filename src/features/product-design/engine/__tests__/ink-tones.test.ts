import { describe, expect, it } from "vitest";

import { inkTonesOfPixels } from "../render/ink-tones";

/** RGBA pixels from [r, g, b, a] tuples. */
const pixels = (...rgba: [number, number, number, number][]) => rgba.flat();
const repeat = (pixel: [number, number, number, number], n: number) =>
  Array.from({ length: n }, () => pixel);

// kltn-docs 01 §4.10, 12 §4.3 (2026-12-02): a black-only template warns about an image with other tones.
describe("inkTonesOfPixels", () => {
  it("is black-white for black ink on white or on transparency", () => {
    expect(inkTonesOfPixels(pixels([0, 0, 0, 255], [255, 255, 255, 255], [10, 10, 10, 0]))).toBe(
      "black-white",
    );
  });

  it("is other for a coloured or a grey pixel", () => {
    expect(inkTonesOfPixels(pixels([0, 0, 0, 255], [178, 34, 34, 255]))).toBe("other");
    expect(inkTonesOfPixels(pixels([0, 0, 0, 255], [128, 128, 128, 255]))).toBe("other");
  });

  it("forgives a few anti-aliased edge pixels of a black logo", () => {
    const logo = [...repeat([0, 0, 0, 255], 98), ...repeat([128, 128, 128, 255], 2)];
    expect(inkTonesOfPixels(pixels(...logo))).toBe("black-white");
  });

  it("ignores pixels too transparent to print, and is null when nothing prints", () => {
    expect(inkTonesOfPixels(pixels([0, 0, 0, 255], [255, 0, 0, 10]))).toBe("black-white");
    expect(inkTonesOfPixels(pixels([255, 0, 0, 0]))).toBeNull();
  });
});
