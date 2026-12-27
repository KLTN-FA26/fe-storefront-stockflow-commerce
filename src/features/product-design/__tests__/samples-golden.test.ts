import { describe, expect, it } from "vitest";

import { goldenNow, type Golden } from "./samples-golden";
import golden from "./samples-golden.json";

/** The kept figures are to a hundredth: nobody sees two of them. */
const HAIR = 0.02;

const isAlike = (a: unknown, b: unknown): boolean => {
  if (typeof a === "number" && typeof b === "number") return Math.abs(a - b) <= HAIR;
  if (Array.isArray(a) && Array.isArray(b))
    return a.length === b.length && a.every((one, i) => isAlike(one, b[i]));
  return a === b;
};

const now: Golden = goldenNow();

describe("the first thirty samples", () => {
  it.each(Object.entries(golden))("are offered and laid as ever: %s", (product, then) => {
    const { offered, laid } = now[product] ?? { offered: [], laid: {} };
    expect(offered).toEqual(then.offered);
    expect(Object.keys(laid)).toEqual(Object.keys(then.laid));
    const changed = Object.entries(then.laid).filter(([name, seen]) => !isAlike(laid[name], seen));
    expect(changed.map(([name]) => name)).toEqual([]);
  });
});
