// @vitest-environment node
import { describe, expect, it } from "vitest";

import type { PixelImage, Rgb } from "../assets/cutout-pixels";
import { INK_AMOUNT, layInk, startSetting } from "../assets/one-ink";
import { readPicture } from "../assets/picture-kind";
import { finish, readTones } from "../assets/tone-map";

type Paint = Rgb | readonly [number, number, number, number] | null;

const SIZE = 200;
const INK: Rgb = [30, 58, 138];
const WHITE: Rgb = [255, 255, 255];
const BLACK: Rgb = [0, 0, 0];
const RED: Rgb = [196, 30, 40];

/** A picture painted by `at`; `null` is see-through. */
function picture(at: (x: number, y: number) => Paint, size = SIZE): PixelImage {
  const data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const paint = at(x, y);
      if (paint) data.set([...paint.slice(0, 3), paint[3] ?? 255], (y * size + x) * 4);
    }
  }
  return { data, width: size, height: size };
}
const inBox = (x: number, y: number, x0: number, y0: number, x1: number, y1: number) =>
  x >= x0 && x < x1 && y >= y0 && y < y1;
const inDisc = (x: number, y: number, cx: number, cy: number, r: number) =>
  (x + 0.5 - cx) ** 2 + (y + 0.5 - cy) ** 2 <= r * r;

type Setting = { amount?: number; inverse?: boolean; photo?: boolean };

/** `image` in one ink, and whether the ink is laid at a place. */
function inked(
  image: PixelImage,
  { amount = INK_AMOUNT.default, inverse = false, photo = false }: Setting = {},
) {
  const { data, width } = finish(layInk(finish(readTones(image, photo)), { amount, inverse }, INK));
  const at = (x: number, y: number) => data[(y * width + x) * 4 + 3]!;
  let cover = 0;
  for (let p = 3; p < data.length; p += 4) cover += data[p]! / 255;
  return {
    data,
    isInk: (x: number, y: number) => at(x, y) === 255,
    at,
    cover: cover / (width * width),
  };
}

const darkSquare = picture((x, y) => (inBox(x, y, 60, 60, 140, 140) ? BLACK : WHITE));
/** Shades from dark on the left to light on the right, with a ripple as skin or leaves have. */
const photograph = (from: number, to: number) =>
  picture((x, y) => {
    const light = from + ((to - from) * x) / SIZE + 14 * Math.sin(x / 5) * Math.cos(y / 7);
    return [light + (y % 30), light, light - (x % 25)];
  });

describe("a picture in one ink", () => {
  it("lays the ink on what is dark and leaves the rest bare, in that ink alone", () => {
    const { data, isInk, at } = inked(darkSquare);
    expect(isInk(100, 100)).toBe(true);
    expect(at(10, 10)).toBe(0);
    for (let p = 0; p < data.length; p += 4) expect([...data.slice(p, p + 3)]).toEqual(INK);
  });

  it("lays it on what is light instead when inverse", () => {
    const { at, isInk } = inked(darkSquare, { inverse: true });
    expect(at(100, 100)).toBe(0);
    expect(isInk(10, 10)).toBe(true);
  });

  it("tells light from dark by what is round it: a light drawing on a dark ground stays bare", () => {
    const gold: Rgb = [214, 175, 84];
    const brown: Rgb = [70, 40, 20];
    const onDark = inked(picture((x, y) => (inBox(x, y, 60, 60, 140, 140) ? gold : brown)));
    expect(onDark.at(100, 100)).toBe(0);
    expect(onDark.isInk(20, 100)).toBe(true);
    const cream: Rgb = [250, 244, 228];
    const onLight = inked(picture((x, y) => (inBox(x, y, 60, 60, 140, 140) ? brown : cream)));
    expect(onLight.isInk(100, 100)).toBe(true);
    expect(onLight.at(20, 100)).toBe(0);
  });

  it("takes more of a photograph with every step of the slider", () => {
    const image = photograph(20, 235);
    const covers = [1, 4, 7, 10].map((amount) => inked(image, { amount, photo: true }).cover);
    expect(covers).toEqual([...covers].sort((a, b) => a - b));
    expect(covers.at(-1)! - covers[0]!).toBeGreaterThan(0.3);
  });

  it("prints every part of a cut-out logo, whatever its colour, and leaves the holes in one", () => {
    const image = picture((x, y) => {
      if (inBox(x, y, 20, 80, 60, 120)) return WHITE;
      if (inBox(x, y, 120, 80, 150, 90)) return WHITE; // in the badge
      return inDisc(x, y, 135, 100, 40) ? RED : null;
    });
    const { isInk, at } = inked(image);
    expect(isInk(40, 100)).toBe(true);
    expect(isInk(135, 120)).toBe(true);
    expect(at(135, 85)).toBe(0);
    expect(at(80, 20)).toBe(0);
  });

  it("has no greys: a soft shadow is ink or nothing", () => {
    const image = picture((x, y) => {
      if (inBox(x, y, 50, 50, 110, 110)) return BLACK;
      return inBox(x, y, 110, 50, 150, 110) ? [0, 0, 0, 250 - 6 * (x - 110)] : null;
    });
    const { data } = inked(image);
    let soft = 0;
    for (let p = 3; p < data.length; p += 4) if (data[p]! > 25 && data[p]! < 230) soft++;
    // The px along the outline of the square and the end of its shadow.
    expect(soft).toBeLessThan(200);
  });

  it("lays ink or nothing on an even colour that is right at the limit", () => {
    // Read as light as `INK_AMOUNT.default` goes, to within a thousandth.
    const grey: Rgb = [142, 142, 142];
    const image = picture((x, y) =>
      inBox(x, y, 0, 0, 40, 40) ? BLACK : inBox(x, y, 40, 0, 80, 40) ? WHITE : grey,
    );
    expect([0, 255]).toContain(inked(image).at(120, 140));
  });

  it("drops dots no plate holds, of ink and of bare paper", () => {
    const image = picture((x, y) => {
      if (inBox(x, y, 20, 20, 22, 22)) return BLACK;
      if (inBox(x, y, 100, 100, 102, 102)) return WHITE;
      return inBox(x, y, 60, 60, 140, 140) ? BLACK : WHITE;
    });
    const { at, isInk } = inked(image);
    expect(at(20, 20)).toBe(0);
    expect(isInk(101, 101)).toBe(true);
  });
});

describe("how a picture starts in one ink", () => {
  const startOf = (image: PixelImage) => {
    const kind = readPicture(image);
    return { ...kind, ...startSetting(finish(readTones(image, kind.photo)), kind, image) };
  };

  it("tells a photograph from a drawing in flat colours", () => {
    expect(readPicture(photograph(20, 235)).photo).toBe(true);
    const drawing = picture((x, y) =>
      inDisc(x, y, 70, 100, 40) ? RED : inDisc(x, y, 130, 100, 40) ? INK : WHITE,
    );
    expect(readPicture(drawing).photo).toBe(false);
  });

  it("prints a light logo on a dark ground as the logo, not as the ground", () => {
    const logo = picture((x, y) => (inBox(x, y, 60, 80, 140, 120) ? WHITE : INK));
    expect(startOf(logo)).toMatchObject({ photo: false, light: true, inverse: true });
    expect(startOf(darkSquare)).toMatchObject({ inverse: false, amount: INK_AMOUNT.default });
  });

  const ORANGE: Rgb = [240, 174, 46];
  const CREAM: Rgb = [255, 246, 229];

  it("prints a pale ring round a paler disc as a ring, not as the line between them", () => {
    const badge = picture((x, y) => {
      if (inBox(x, y, 85, 85, 115, 115)) return [74, 44, 32];
      if (inDisc(x, y, 100, 100, 74)) return CREAM;
      return inDisc(x, y, 100, 100, 94) ? ORANGE : null;
    });
    const start = startOf(badge);
    const { isInk, at } = inked(badge, start);
    expect(start).toMatchObject({ photo: false, inverse: false });
    expect(start.amount).toBeGreaterThan(INK_AMOUNT.default);
    expect(isInk(100, 16)).toBe(true); // the middle of the ring
    expect(isInk(100, 100)).toBe(true);
    expect(at(100, 60)).toBe(0);
  });

  it("keeps a coloured badge with dark letters a badge, and the letters its holes", () => {
    const badge = picture((x, y) => {
      if (inBox(x, y, 60, 85, 90, 115) || inBox(x, y, 110, 85, 140, 115)) return [30, 77, 43];
      return inDisc(x, y, 100, 100, 90) ? [127, 183, 126] : null;
    });
    const start = startOf(badge);
    const { isInk, at } = inked(badge, start);
    expect(start.inverse).toBe(true);
    expect(isInk(100, 40)).toBe(true);
    expect(at(75, 100)).toBe(0);
    // On an opaque ground the same letters are printed themselves: the ground is no badge.
    const onWhite = picture((x, y) => (inBox(x, y, 60, 85, 90, 115) ? [30, 77, 43] : WHITE));
    expect(startOf(onWhite).inverse).toBe(false);
  });

  it("starts a dark photograph with less ink than a pale one, so that both show", () => {
    const dark = startOf(photograph(5, 70));
    const pale = startOf(photograph(170, 245));
    for (const [image, start] of [
      [photograph(5, 70), dark],
      [photograph(170, 245), pale],
    ] as const) {
      const { cover } = inked(image, start);
      expect(cover).toBeGreaterThan(0.2);
      expect(cover).toBeLessThan(0.75);
    }
    expect(dark.amount).toBeLessThanOrEqual(pale.amount);
  });

  it("turns a picture round that would print as nothing", () => {
    const pale = picture((x, y) => (inBox(x, y, 60, 60, 140, 140) ? [252, 252, 250] : null));
    const { cover } = inked(pale, startOf(pale));
    expect(cover).toBeGreaterThan(0.1);
  });
});
