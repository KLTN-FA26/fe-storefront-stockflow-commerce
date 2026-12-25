import { afterEach, describe, expect, it, vi } from "vitest";

import { PRINT_ZONES } from "../../data/landing-assets";
import { CUP_WALL, drawCupComposite } from "../cup-composite";

const SIZE = { width: 1200, height: 1500 };

interface Call {
  on: HTMLCanvasElement;
  name: string;
  at: readonly unknown[];
  mode: string;
}

/** Has every canvas only write down, in one list, what is asked of it. */
function record() {
  const calls: Call[] = [];
  const contexts = new Map<HTMLCanvasElement, unknown>();
  vi.spyOn(HTMLCanvasElement.prototype, "getContext").mockImplementation(function (
    this: HTMLCanvasElement,
  ) {
    if (!contexts.has(this)) {
      const state: Record<string, unknown> = { globalCompositeOperation: "source-over" };
      const answer = (name: string) => {
        if (name in state) return state[name];
        return (...at: unknown[]) => {
          calls.push({ on: this, name, at, mode: String(state.globalCompositeOperation) });
          return name === "measureText" ? { width: 100 } : undefined;
        };
      };
      contexts.set(this, new Proxy(state, { get: (_, name) => answer(String(name)) }));
    }
    return contexts.get(this) as never;
  });
  return calls;
}

afterEach(() => vi.restoreAllMocks());

describe("the print on the cup", () => {
  const draw = (ink: string) => {
    const calls = record();
    const canvas = Object.assign(document.createElement("canvas"), SIZE);
    const photo = document.createElement("canvas");
    drawCupComposite(canvas, { photo, ink, text: "An" });
    return { calls, canvas, photo };
  };

  it("goes a hair past the paper on both sides, so that no line of bare paper is left beside it", () => {
    for (const side of ["halfTop", "halfBottom"] as const) {
      const past = (CUP_WALL[side] - PRINT_ZONES.cup[side]) * SIZE.width;
      expect(past).toBeGreaterThan(1.2);
      expect(past).toBeLessThan(3);
    }
  });

  it("is cut by one outline: a single arc at the top, from side to side", () => {
    const { calls } = draw("#7a1026");
    const cut = calls.findIndex(({ name }) => name === "clip");
    const path = calls.slice(0, cut).findLastIndex(({ name }) => name === "beginPath");
    const arcs = calls.slice(path + 1, cut);
    expect(arcs.map(({ name }) => name)).toEqual(["ellipse", "ellipse", "closePath"]);
    const [x, y, across, , , from, to] = arcs[0]!.at as number[];
    expect([x, y, across]).toEqual([
      CUP_WALL.centre * SIZE.width,
      CUP_WALL.top * SIZE.height,
      CUP_WALL.halfTop * SIZE.width,
    ]);
    expect([from, to]).toEqual([Math.PI, 0]);
  });

  it("has the paper's light on the ink, and leaves the cup's own outline and shadow as they are", () => {
    const { calls, canvas, photo } = draw("#7a1026");
    const lit = calls.filter(({ name, at }) => name === "drawImage" && at[0] === photo);
    expect(lit.map(({ on, mode }) => [on === canvas, mode])).toEqual([
      [true, "source-over"],
      [false, "multiply"],
    ]);
    const onCup = calls.filter(({ on, name }) => on === canvas && name === "drawImage");
    expect(onCup.map(({ mode }) => mode)).toEqual(["source-over", "source-atop"]);
  });

  it("is not there without an ink", () => {
    const { calls } = draw("");
    expect(calls.filter(({ name }) => name === "drawImage")).toHaveLength(1);
  });
});
