import { describe, expect, it } from "vitest";

import { LANDING_ASSETS } from "../../data/landing-assets";
import { type Box, CREEP, CUP_PICTURE, type CupPose, layoutFor, PIECE_ASPECT } from "../layout";
import { dockSeen, onWall, tableSeen } from "../projection";
import { placeAt, wordsOf, YARD } from "../reel";

/** The stage in the windows the page is looked at in: what the header leaves of them, and the page's own rem there. */
const STAGES = [
  [1280, 656, 16],
  [1440, 836, 16],
  [1853, 856, 16],
  [1920, 1016, 16.6],
  [3440, 1210, 22.6],
] as const;

/** Where the words of the press end there as the browser sets them, their title and the line under it: left, right, foot. */
const PRESS: Readonly<Record<number, readonly (readonly [number, number, number])[]>> = {
  1280: [
    [40, 397, 146],
    [40, 397, 193],
  ],
  1440: [
    [40, 411, 175],
    [40, 411, 222],
  ],
  1853: [
    [153, 602, 212],
    [153, 563, 261],
  ],
  1920: [
    [41, 506, 231],
    [41, 466, 282],
  ],
  3440: [
    [627, 1261, 301],
    [627, 1208, 370],
  ],
};
/** The far edge of the table the stacks lie on, from its corner on, in shares of their photograph. */
const TABLE = [
  [-0.265, 0.478],
  [-0.1, 0.4],
  [0, 0.352],
  [0.1, 0.303],
  [0.27, 0.222],
] as const;

/** The cup itself, without what is empty of its picture. */
const cupBody = ({ x, y, height }: CupPose): Box => {
  const width = height * CUP_PICTURE.aspect;
  return {
    left: x + (CUP_PICTURE.left - 0.5) * width,
    right: x + (CUP_PICTURE.right - 0.5) * width,
    top: y + (CUP_PICTURE.top - 0.5) * height,
    bottom: y + (CUP_PICTURE.foot - 0.5) * height,
  };
};

const meet = (a: Box, b: Box) =>
  a.left < b.right && b.left < a.right && a.top < b.bottom && b.top < a.bottom;

describe.each(STAGES)("a stage of %i by %i", (width, height, rem) => {
  const at = layoutFor(width, height, rem);
  /** As the camera has crept up to it when the place is half gone through. */
  const seen = (x: number) => width / 2 + (x - width / 2) * (1 + CREEP * 1.5);

  it("stands the cup and its flat piece side by side, from margin to margin", () => {
    const cup = cupBody(at.flat);
    expect(meet(cup, at.sheet)).toBe(false);
    expect(seen(cup.left)).toBeGreaterThan(at.pad - 1);
    expect(seen(at.sheet.right)).toBeLessThan(width - at.pad + 1);
    // What a low window leaves over is shared out.
    expect(seen(cup.left) - at.pad).toBeCloseTo(width - at.pad - seen(at.sheet.right), 6);
    for (const box of [cup, at.sheet]) {
      expect(box.top).toBeGreaterThan(0);
      expect(box.bottom).toBeLessThan(height * 0.9);
    }
    const { left, right, top, bottom } = at.sheet;
    expect((right - left) / (bottom - top)).toBeCloseTo(PIECE_ASPECT, 3);
  });

  it("keeps the cup its size when it goes over there", () => {
    expect(at.flat.height / at.design.height).toBeGreaterThan(0.9);
    expect(at.flat.height / at.design.height).toBeLessThanOrEqual(1);
  });

  it("stands the cup and the blanks clear of the words, and the opening's cup whole in the window", () => {
    expect(cupBody(at.design).left).toBeGreaterThan(at.words.right);
    expect(at.stacks.left).toBeGreaterThan(at.words.right);
    const hero = cupBody(at.hero);
    expect(hero.right).toBeLessThan(width);
    expect(hero.top).toBeGreaterThan(0);
    expect(at.hero.height * (CUP_PICTURE.foot - CUP_PICTURE.top)).toBeLessThan(height * 0.72);
  });

  it("shows the words of the press on the dark beside the table, never on it", () => {
    /** How low the table's edge runs in the window at a point across it; before its corner there is none. */
    const edgeAt = (x: number, now: number, lean: number) => {
      const [left, top, w, h] = tableSeen(now, at, { width, height }, lean);
      const edge = TABLE.map(([u, v]) => [(left + u * w) * width, (top + v * h) * height] as const);
      const next = edge.findIndex(([right]) => x <= right);
      if (next < 1) return next ? edge.at(-1)![1] : Infinity;
      const [[x0, y0], [x1, y1]] = [edge[next - 1]!, edge[next]!];
      return y0 + ((y1 - y0) * (x - x0)) / (x1 - x0);
    };
    const clear = (id: "print" | "warehouse", share: number, lean: number) => {
      const { from, way } = placeAt(id);
      for (const [left, right, foot] of PRESS[width]!)
        for (const x of [left, (left + right) / 2, right])
          expect(edgeAt(x, from + way * share, lean)).toBeGreaterThan(foot);
    };
    for (let share = wordsOf("print").come[0]; share <= 1; share += 0.005) clear("print", share, 0);
    for (const lean of [0, 0.5, 1]) clear("print", 1, lean);
    for (let share = 0; share <= wordsOf("warehouse").go[1]; share += 0.01)
      clear("warehouse", share, 1);
  });

  it("comes to the dock no nearer than its photograph is fine", () => {
    const { from, way } = placeAt("dock");
    const across = at.frame.width;
    let before = Infinity;
    for (let share = YARD.comes; share <= 1; share += 0.01) {
      const { close } = dockSeen(from + way * share, across);
      // How many of the window's dots one of the photograph's takes.
      expect((close * across) / LANDING_ASSETS.P5.width).toBeLessThan(2.5);
      expect(close).toBeLessThanOrEqual(before);
      before = close;
    }
    expect(dockSeen(from + way, across).close).toBeCloseTo(1, 6);
  });

  it("letters the hall's end wall under the header, from when it can be read till it is gone", () => {
    const { from, way } = placeAt("dock");
    const last = wordsOf("dock").go[1];
    for (let share = -0.05; share <= last; share += 0.01) {
      const { y, scale } = onWall(from + way * share, at, { width, height }, 1);
      // Three lines of the headline and two under them (words.module.css).
      const tall = (3 * 8.5 * 1.1 + 2.125 + 2 * 2.125 * 1.35) * rem * scale;
      expect(y - tall / 2).toBeGreaterThan(0);
    }
  });
});
