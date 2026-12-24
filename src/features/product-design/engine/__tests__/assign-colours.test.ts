import { describe, expect, it } from "vitest";

import {
  assignColours,
  fitsLimit,
  freeColour,
  type ColourContext,
} from "../document/assign-colours";
import { countColours, type ColourRules } from "../document/inks";
import type { Hex, Ink } from "../document/schema";

const [A, B, C, D] = ["#DC2626", "#2563EB", "#16A34A", "#FACC15"] as const;
const [X, Y, Z] = ["#7C3AED", "#F97316", "#78350F"] as const;
const W = "#FFFFFF";

const subsets = <T>(all: readonly T[]): T[][] =>
  all.reduce<T[][]>((sets, item) => [...sets, ...sets.map((set) => [...set, item])], [[]]);

type Over = Omit<Partial<ColourContext>, "print" | "rules"> & {
  rules?: Partial<ColourRules>;
  underbase?: boolean;
};
const contextOf = (
  inks: Ink[],
  { rules, underbase = false, ...over }: Over = {},
): ColourContext => ({
  print: { methodCode: "SCREEN", layout: "WRAP", underbase, inks },
  rules: {
    inkMode: "SPOT",
    maxColours: 3,
    whiteInk: true,
    whiteCounts: true,
    whiteUnderbase: true,
    ...rules,
  },
  whiteStock: false,
  continuousImage: false,
  ground: [],
  used: inks.map((ink) => ink.hex),
  ...over,
});
const inks = (...hexes: Hex[]): Ink[] => hexes.map((hex) => ({ hex }));

describe("assignColours", () => {
  it(
    "never goes over the limit, never worse than it was, never one colour twice",
    { timeout: 60_000 },
    () => {
      const artworks = subsets<Hex>([A, X, Y, Z, W]).filter((s) => s.length > 0 && s.length <= 4);
      const flags = [false, true];
      const wrong: unknown[] = [];
      let tried = 0;
      for (const listed of subsets<Hex>([A, B, C, D, W]))
        for (const ground of [[], [A], [W]] as Hex[][]) {
          if (ground[0] && !listed.includes(ground[0])) continue;
          for (const spot of flags)
            for (const inkMode of ["SPOT", "PROCESS", "PROCESS_SPOT"])
              for (const whiteCounts of flags)
                for (const underbase of flags)
                  for (const whiteStock of flags)
                    for (const continuousImage of flags) {
                      if (continuousImage && inkMode === "SPOT") continue;
                      const print = listed.map((hex) => ({
                        hex,
                        ...(spot && hex === A ? { spot } : {}),
                      }));
                      for (let maxColours = 1; maxColours <= 6; maxColours++) {
                        const ctx = contextOf(print, {
                          rules: { inkMode, maxColours, whiteCounts },
                          underbase,
                          whiteStock,
                          continuousImage,
                          ground,
                        });
                        const count = (list: Ink[]) =>
                          countColours(
                            { ...ctx.print!, inks: list },
                            ctx.rules!,
                            whiteStock,
                            continuousImage,
                          ).colours;
                        const before = count(print);
                        for (const own of artworks) {
                          if (!fitsLimit(own, ctx)) continue;
                          tried++;
                          const out = assignColours(own, ctx);
                          const after =
                            out &&
                            count([
                              ...print,
                              ...inks(...out.filter((hex) => !listed.includes(hex))),
                            ]);
                          if (
                            out === null ||
                            after === null ||
                            out.length !== own.length ||
                            new Set(out).size !== out.length ||
                            after > Math.max(maxColours, before)
                          )
                            wrong.push({ own, out, listed, ground, maxColours, before, after });
                        }
                      }
                    }
        }
      expect(wrong.slice(0, 3)).toEqual([]);
      expect(tried).toBeGreaterThan(100_000);
    },
  );

  it("takes the colours the design already prints", () => {
    expect(assignColours([X, Y], contextOf(inks(C, D)))).toEqual([C, D]);
    // Its own colour, where the design has it, stays in its place.
    expect(assignColours([X, D], contextOf(inks(C, D)))).toEqual([C, D]);
  });

  it("keeps its own while there is room for them", () => {
    expect(assignColours([X, Y], contextOf([]))).toEqual([X, Y]);
    expect(assignColours([X, Y], contextOf(inks(C)))).toEqual([C, Y]);
  });

  it("turns white rather than vanish on a ground of the only colour, where white costs nothing", () => {
    const one = { rules: { maxColours: 1 }, ground: [A] };
    expect(assignColours([X], contextOf(inks(A), { ...one, whiteStock: true }))).toEqual([W]);
    const free = { ...one, rules: { maxColours: 1, whiteCounts: false } };
    expect(assignColours([X], contextOf(inks(A), free))).toEqual([W]);
    expect(assignColours([X], contextOf(inks(A), one))).toEqual([A]);
  });

  it("puts no white where the method has no white ink and the stock is not white", () => {
    const noWhite = { rules: { whiteInk: false, whiteCounts: false } };
    const colours = assignColours([W, X], contextOf([], noWhite))!;
    expect(colours).not.toContain(W);
    expect(colours[1]).toBe(X);
    const full = { rules: { ...noWhite.rules, maxColours: 1 }, ground: [A] };
    expect(assignColours([X], contextOf(inks(A), full))).toEqual([A]);
  });

  it("has no limit before a print method is chosen", () => {
    const ctx: ColourContext = {
      whiteStock: true,
      continuousImage: false,
      ground: [],
      used: [A],
    };
    expect(fitsLimit([X, Y, Z, W], ctx)).toBe(true);
    expect(assignColours([X, Y, Z], ctx)).toEqual([A, Y, Z]);
  });
});

describe("fitsLimit", () => {
  it("counts the underbase and a photo the design has", () => {
    expect(fitsLimit([X, Y, Z], contextOf([]))).toBe(true);
    expect(fitsLimit([X, Y, Z], contextOf([], { underbase: true }))).toBe(false);
    expect(fitsLimit([X, Y], contextOf([], { underbase: true }))).toBe(true);
    const photo = { rules: { inkMode: "PROCESS" }, continuousImage: true };
    expect(fitsLimit([X], contextOf([], photo))).toBe(false);
  });
});

describe("freeColour, a new base's", () => {
  it("is a colour of the design that is neither the shape's nor the ground's", () => {
    expect(freeColour(contextOf(inks(A, B, C), { ground: [B] }), [A])).toBe(C);
  });

  it("is a new one while there is room, not a white nobody sees on white stock", () => {
    const colour = freeColour(contextOf(inks(A), { whiteStock: true }), [A]);
    expect(colour).not.toBeNull();
    expect([A, W]).not.toContain(colour);
    // Over a ground white shows.
    expect(freeColour(contextOf(inks(A, B), { whiteStock: true, ground: [B] }), [A])).toBe(W);
  });

  it("is white over a pattern, where white costs nothing", () => {
    const free = { whiteStock: true, patterned: true, rules: { whiteCounts: false } };
    expect(freeColour(contextOf(inks(A), free), [A])).toBe(W);
    // One the design prints still comes first.
    expect(freeColour(contextOf(inks(A, B), free), [A])).toBe(B);
  });

  it("is none when no colour is left", () => {
    expect(freeColour(contextOf(inks(A), { rules: { maxColours: 1 } }), [A])).toBeNull();
  });
});
