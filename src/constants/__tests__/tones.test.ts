import { readFileSync } from "node:fs";

import { describe, expect, it } from "vitest";

import { TONES, type Tone } from "../tones";

const css = readFileSync("src/app/globals.css", "utf8");

/** A colour of globals.css as it is first said, the way printed matter keeps it in both themes. */
function rgb(name: string): number[] {
  const hex = new RegExp(`${name}: #([0-9a-f]{6});`).exec(css)?.[1];
  if (!hex) throw new Error(`${name} is no plain colour of globals.css`);
  return [0, 2, 4].map((at) => parseInt(hex.slice(at, at + 2), 16));
}
const light = (color: number[]) => {
  const [r = 0, g = 0, b = 0] = color.map((part) => {
    const c = part / 255;
    return c <= 0.04045 ? c / 12.92 : ((c + 0.055) / 1.055) ** 2.4;
  });
  return 0.2126 * r + 0.7152 * g + 0.0722 * b;
};
function contrast(a: number[], b: number[]) {
  const [low = 0, high = 0] = [light(a), light(b)].sort((x, y) => x - y);
  return (high + 0.05) / (low + 0.05);
}

describe("words on a tone", () => {
  it.each(Object.keys(TONES) as Tone[])("read on %s, the second ink too", (tone) => {
    const ground = rgb(TONES[tone].ground.slice(4, -1));
    const words = rgb(TONES[tone].words === "paper" ? "--stock-paper" : "--stock-ink");
    // What `[data-words]` mixes for `--ink-secondary`.
    const second = words.map((part, at) => part * 0.88 + ground[at]! * 0.12);
    expect(contrast(words, ground)).toBeGreaterThanOrEqual(5.5);
    expect(contrast(second, ground)).toBeGreaterThanOrEqual(4.5);
  });
});
