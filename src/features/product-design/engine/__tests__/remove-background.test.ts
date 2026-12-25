// @vitest-environment node
import { describe, expect, it } from "vitest";

import type { PixelImage, RemovalOptions } from "../assets/cutout-pixels";
import { readGround } from "../assets/ground";
import { removeGround } from "../assets/remove-background";

type Rgb = readonly [number, number, number];
const WHITE: Rgb = [255, 255, 255];
const RED: Rgb = [216, 44, 53];
const KRAFT: Rgb = [176, 142, 102];

/** What is painted at a point of the unit image; between two colours the pixel is their blend, as a scaled image's. */
type Scene = (x: number, y: number) => Rgb;

/** The scene at `size` × `size`, each pixel the mean of 4 × 4 samples (blended edges), with `noise` in every channel. */
function draw(scene: Scene, size: number, noise = 0): PixelImage {
  let seed = 7;
  const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const data = new Uint8ClampedArray(size * size * 4);
  for (let y = 0; y < size; y++) {
    for (let x = 0; x < size; x++) {
      const sum = [0, 0, 0];
      for (let k = 0; k < 16; k++) {
        const colour = scene((x + ((k % 4) + 0.5) / 4) / size, (y + ((k >> 2) + 0.5) / 4) / size);
        for (let c = 0; c < 3; c++) sum[c]! += colour[c]!;
      }
      const at = (y * size + x) * 4;
      for (let c = 0; c < 3; c++) {
        data[at + c] = sum[c]! / 16 + (random() * 2 - 1) * noise;
      }
      data[at + 3] = 255;
    }
  }
  return { data, width: size, height: size };
}

const within = (x: number, y: number, r: number) => (x - 0.5) ** 2 + (y - 0.5) ** 2 < r * r;
const disc =
  (ground: Rgb, ink: Rgb): Scene =>
  (x, y) =>
    within(x, y, 0.3) ? ink : ground;
/** A ring: the ground's colour shows through its middle. */
const ring: Scene = (x, y) => (within(x, y, 0.3) && !within(x, y, 0.15) ? RED : WHITE);

const pixel = ({ data, width }: PixelImage, x: number, y: number) => [
  ...data.slice((y * width + x) * 4, (y * width + x) * 4 + 4),
];
const middle = (image: PixelImage) => pixel(image, image.width / 2, image.height / 2);

function cut(image: PixelImage, options: Partial<RemovalOptions> = {}) {
  const ground = readGround(image);
  if (ground.kind !== "plain") throw new Error(`no plain ground: ${ground.kind}`);
  return removeGround(image, {
    colour: ground.colour,
    strength: ground.strength,
    inside: false,
    shadow: !ground.greyShapes,
    ...options,
  });
}

/** A red disc on `ground` and its soft shadow, `most` of the ground's light gone where it is darkest. */
const shadowed =
  (most: number, ground: Rgb = WHITE, ink: Rgb = RED, hole = 0): Scene =>
  (x, y) => {
    if (within(x, y, 0.3) && !within(x, y, hole)) return ink;
    const away = Math.max(0, Math.hypot(x - 0.55, y - 0.55) - 0.24);
    const left = 1 - Math.max(0, most / 255) * Math.max(0, 1 - away / 0.12);
    return [ground[0] * left, ground[1] * left, ground[2] * left];
  };
const DISC = Math.PI * 0.09;

/** The painted pixels printed on `stock` that are neither it, nor `ink`, nor a blend of the two. */
function strays({ data }: PixelImage, stock: Rgb, ink: Rgb): number {
  let count = 0;
  for (let i = 0; i < data.length; i += 4) {
    const alpha = data[i + 3]! / 255;
    if (alpha === 0) continue;
    const off = [0, 1, 2].some((c) => {
      const printed = data[i + c]! * alpha + stock[c]! * (1 - alpha);
      const [low, high] = [Math.min(stock[c]!, ink[c]!), Math.max(stock[c]!, ink[c]!)];
      return printed < low - 24 || printed > high + 24;
    });
    if (off) count++;
  }
  return count;
}

describe("readGround", () => {
  it.each([
    ["white", WHITE],
    ["a dark colour", [27, 58, 140] as Rgb],
  ])("reads a plain ground of %s", (_name, colour) => {
    expect(readGround(draw(disc(colour, RED), 60))).toMatchObject({ kind: "plain", colour });
  });

  it("asks for more strength on a noisy ground than on a clean one", () => {
    const strength = (noise: number) => {
      const ground = readGround(draw(disc([210, 204, 196], RED), 120, noise));
      return ground.kind === "plain" ? ground.strength : 0;
    };
    expect(strength(0)).toBe(24);
    expect(strength(20)).toBeGreaterThan(36);
  });

  it("still finds the ground when the subject touches an edge", () => {
    const bar: Scene = (x) => (x > 0.4 && x < 0.6 ? RED : WHITE);
    expect(readGround(draw(bar, 60))).toMatchObject({ kind: "plain", colour: WHITE });
  });

  it("finds none where no one colour runs round the border", () => {
    const gradient: Scene = (x, y) => [x * 255, y * 255, 255 - x * 255];
    expect(readGround(draw(gradient, 60))).toEqual({ kind: "none" });
  });

  it("says so when the border is see-through already", () => {
    const image = draw(disc(WHITE, RED), 60);
    for (let i = 0; i < image.data.length; i += 4) if (image.data[i] === 255) image.data[i + 3] = 0;
    expect(readGround(image)).toEqual({ kind: "transparent" });
  });
});

describe("removeGround", () => {
  it("takes the ground out and keeps the subject's colour and the size", () => {
    const image = draw(disc(WHITE, RED), 200);
    const { image: out, removed, painted } = cut(image);
    expect(pixel(out, 0, 0)).toEqual([0, 0, 0, 0]);
    expect(middle(out)).toEqual([...RED, 255]);
    expect([out.width, out.height]).toEqual([200, 200]);
    expect(removed + painted).toBeCloseTo(1);
    expect(painted).toBeCloseTo(Math.PI * 0.09, 1);
  });

  it("does not touch the image it was given", () => {
    const image = draw(disc(WHITE, RED), 60);
    const before = image.data.slice();
    cut(image);
    expect(image.data).toEqual(before);
  });

  it("leaves no pale line round the subject on a darker stock", () => {
    const image = draw(disc(WHITE, RED), 200);
    expect(strays(image, KRAFT, RED)).toBeGreaterThan(0);
    expect(strays(cut(image).image, KRAFT, RED)).toBe(0);
  });

  it.each([400, 4000])(
    "leaves no specks of a noisy ground at %i px",
    { timeout: 60_000 },
    (size) => {
      const ground: Rgb = [226, 221, 212];
      const { image: out, painted } = cut(draw(disc(ground, RED), size, 26));
      expect(painted).toBeCloseTo(Math.PI * 0.09, 1);
      let specks = 0;
      for (let y = 0; y < size; y++) {
        for (let x = 0; x < size; x++) {
          if (out.data[(y * size + x) * 4 + 3]! > 0 && !within(x / size, y / size, 0.32)) specks++;
        }
      }
      expect(specks).toBe(0);
    },
  );

  it("keeps what is enclosed until asked, and says how much there is", () => {
    const image = draw(ring, 200);
    const kept = cut(image);
    expect(middle(kept.image)).toEqual([...WHITE, 255]);
    expect(kept.enclosed).toBeCloseTo(Math.PI * 0.15 ** 2, 1);
    const cleared = cut(image, { inside: true });
    expect(middle(cleared.image)).toEqual([0, 0, 0, 0]);
    expect(cleared.enclosed).toBe(0);
    expect(strays(cleared.image, KRAFT, RED)).toBe(0);
  });

  it("keeps a pale colour of the subject beside a dark one", () => {
    const cream: Rgb = [255, 233, 168];
    const two: Scene = (x, y) => (within(x, y, 0.3) ? (x < 0.5 ? cream : RED) : WHITE);
    const { image: out } = cut(draw(two, 200));
    expect(pixel(out, 60, 100)).toEqual([...cream, 255]);
    expect(pixel(out, 140, 100)).toEqual([...RED, 255]);
  });

  it("keeps thin strokes", () => {
    const stroke: Scene = (x, y) => (Math.abs(y - 0.5) < 0.005 && x > 0.2 && x < 0.8 ? RED : WHITE);
    const { image: out } = cut(draw(stroke, 200));
    expect(pixel(out, 100, 100)).toEqual([...RED, 255]);
  });

  it("leaves a soft shadow when told to, but for what a higher strength takes", () => {
    const image = draw(shadowed(70), 300);
    expect(cut(image, { shadow: false }).painted).toBeGreaterThan(0.3);
    const { image: out, painted } = cut(image, { shadow: false, strength: 75 });
    expect(painted).toBeCloseTo(Math.PI * 0.09, 1);
    expect(middle(out)).toEqual([...RED, 255]);
  });

  it("leaves nothing painted when the strength reaches the subject", () => {
    const pale: Rgb = [235, 235, 235];
    expect(cut(draw(disc(WHITE, pale), 100), { strength: 60 }).painted).toBe(0);
  });
});

describe("the shadow on the ground", () => {
  it.each([
    ["a light one", 60, WHITE, 300],
    ["a dark one", 130, WHITE, 300],
    ["on a coloured ground", 90, KRAFT, 300],
    ["in a large image", 130, WHITE, 1600],
  ])("goes with it: %s", { timeout: 60_000 }, (_name, most, ground, size) => {
    const result = cut(draw(shadowed(most, ground), size, 3));
    expect(Math.abs(result.painted - DISC)).toBeLessThan(0.004);
    expect(result.shadow).toBeGreaterThan(0.01);
    expect(middle(result.image).slice(3)).toEqual([255]);
    // Printed on a blue stock, no grey line is left round the subject.
    expect(strays(result.image, [27, 58, 140], RED)).toBe(0);
  });

  it("is not seen where there is none", () => {
    expect(cut(draw(disc(WHITE, RED), 200, 3)).shadow).toBe(0);
  });

  it.each([
    ["grey", disc(WHITE, [200, 200, 200])],
    ["pale grey", disc(WHITE, [222, 222, 222])],
    ["a darker tone of the ground", disc(KRAFT, [132, 106, 76])],
  ])("is not a flat %s of the subject", (_name, scene) => {
    const { painted, shadow } = cut(draw(scene, 300, 3));
    expect(painted).toBeCloseTo(DISC, 2);
    expect(shadow).toBe(0);
  });

  it("is not a grey subject with blurred edges", () => {
    const blurred: Scene = (x, y) => {
      const share = Math.min(1, Math.max(0, (0.302 - Math.hypot(x - 0.5, y - 0.5)) / 0.004));
      const v = 255 - share * 75;
      return [v, v, v];
    };
    const { image: out, painted } = cut(draw(blurred, 1000, 3));
    expect(painted).toBeCloseTo(DISC, 2);
    expect(middle(out)[3]).toBe(255);
  });

  it.each([200, 190, 160])(
    "is left alone beside a grey shape (%i), which it may be as dark as",
    { timeout: 60_000 },
    (v) => {
      const image = draw(shadowed(130, WHITE, [v, v, v]), 1200, 3);
      const result = cut(image);
      // Nothing tells the two apart there, so the shadow stays: the strength is the customer's to raise.
      expect(result.shadow).toBe(0);
      expect(result.painted).toBe(cut(image, { shadow: false }).painted);
    },
  );

  it("is left alone beside a line of grey type too", { timeout: 60_000 }, () => {
    const scene = shadowed(130);
    const type: Scene = (x, y) => {
      const bar = y > 0.88 && y < 0.92 && x > 0.2 && x < 0.8 && (x * 50) % 1 < 0.4;
      return bar ? [150, 150, 150] : scene(x, y);
    };
    const { image: out, shadow } = cut(draw(type, 800, 3));
    expect(shadow).toBe(0);
    expect(pixel(out, 163, 720)[3]).toBe(255);
  });

  it("inside the subject stays until asked, and then goes though no ground shows there", () => {
    const image = draw(shadowed(130, WHITE, RED, 0.06), 600, 3);
    // The hole lies in the shadow's own middle: make it fade there.
    const { width, data } = image;
    for (let i = 0; i < data.length; i += 4) {
      const [x, y] = [(i / 4) % width, Math.floor(i / 4 / width)];
      if (!within(x / width, y / width, 0.06)) continue;
      for (let c = 0; c < 3; c++) data[i + c] = 125 + ((x / width - 0.44) / 0.12) * 80;
    }
    const kept = cut(image);
    expect(middle(kept.image)[3]).toBe(255);
    expect(kept.enclosed).toBeGreaterThan(0.005);
    expect(middle(cut(image, { inside: true }).image)[3]).toBe(0);
  });

  it("is not a glow in a colour of its own", () => {
    const glow: Scene = (x, y) => {
      const share = Math.min(1, Math.max(0, (0.4 - Math.hypot(x - 0.5, y - 0.5)) / 0.2));
      return [255 - share * 39, 255 - share * 211, 255 - share * 202];
    };
    const image = draw(glow, 300);
    // Only its palest rim, a shade of pink one step off white, reads as shadow.
    expect(cut(image).painted).toBeGreaterThan(cut(image, { shadow: false }).painted - 0.06);
    expect(cut(image, { shadow: false }).painted).toBeGreaterThan(0.4);
  });

  it("gives way to a low strength, which asks to keep what is pale", () => {
    const pale = draw(disc(WHITE, [240, 240, 240]), 200);
    expect(cut(pale, { strength: 8 }).painted).toBeCloseTo(DISC, 2);
  });
});
