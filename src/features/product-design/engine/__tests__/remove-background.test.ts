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
    ...options,
  });
}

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

  it("takes a soft shadow out at a higher strength", () => {
    const shadow: Scene = (x, y) => {
      if (within(x, y, 0.3)) return RED;
      const away = Math.hypot(x - 0.55, y - 0.55);
      const dark = Math.max(0, 70 - Math.max(0, away - 0.28) * 700);
      return [255 - dark, 255 - dark, 255 - dark];
    };
    const image = draw(shadow, 300);
    expect(cut(image).painted).toBeGreaterThan(0.3);
    const { image: out, painted } = cut(image, { strength: 75 });
    expect(painted).toBeCloseTo(Math.PI * 0.09, 1);
    expect(middle(out)).toEqual([...RED, 255]);
  });

  it("leaves nothing painted when the strength reaches the subject", () => {
    const pale: Rgb = [235, 235, 235];
    expect(cut(draw(disc(WHITE, pale), 100), { strength: 60 }).painted).toBe(0);
  });
});
