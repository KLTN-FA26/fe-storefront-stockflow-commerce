import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { keyOf, type Print } from "../goods";
import { ask, enter, PAUSE } from "../press";

import type { Place } from "../place";
import type { ProductCode } from "@/content/pages/products";

vi.mock("../goods", async (importOriginal) => {
  const real = await importOriginal<{ keyOf: typeof keyOf }>();
  class Goods {
    constructor(readonly gl: unknown) {}
    photo = () => Promise.resolve("photo");
    print = () => Promise.resolve("art");
    keep = () => undefined;
    free = () => undefined;
  }
  return { ...real, Goods, idle: () => Promise.resolve() };
});
const gl = { lost: false };
vi.mock("../surface", () => ({ surface: () => Promise.resolve(gl) }));

const SAMPLE: Print = { name: "StockFlow", colour: "red" };
const events: string[] = [];
const leaves: (() => void)[] = [];
let still = false;

/** A place that takes 260 ms to be printed and says what was done to it. */
function place(code: ProductCode, seen = true) {
  const made = {
    seen,
    open: true,
    worn: null as string | null,
    wanted: SAMPLE,
    product: { code, src: "", slip: 0, dent: 0, under: SAMPLE },
    opened: () => Promise.resolve(),
    wear: (_: unknown, key: string) => {
      made.worn = key;
      events.push(`wears ${key}`);
    },
    print: async (_: unknown, key: string) => {
      events.push(`${Math.round(performance.now())} prints ${key}`);
      await new Promise((done) => setTimeout(done, 260));
      made.worn = key;
    },
    close: () => undefined,
  };
  leaves.push(enter(made as unknown as Place));
  return made;
}

beforeEach(() => {
  vi.useFakeTimers({ now: 0 });
  vi.stubGlobal("matchMedia", () => ({ matches: still }));
});
afterEach(() => {
  leaves.splice(0).forEach((leave) => leave());
  events.length = 0;
  still = false;
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

const type = (places: { wanted: Print }[], name: string) => {
  for (const each of places) each.wanted = { name, colour: "red" };
  ask(PAUSE);
};

describe("the page's one press", () => {
  it("prints product after product, in the page's order, once the typing has stopped", async () => {
    const shelf = [place("CUP_KRAFT"), place("CUP_PET"), place("CUP_PP")];
    ask();
    await vi.advanceTimersByTimeAsync(10);
    expect(events.splice(0)).toEqual(shelf.map(({ worn }) => `wears ${worn}`));

    const start = performance.now();
    type(shelf, "Trà");
    await vi.advanceTimersByTimeAsync(200);
    type(shelf, "Trà Hiên");
    await vi.advanceTimersByTimeAsync(2000);
    const at = (order: number) => Math.round(start + 200 + PAUSE + order * 260);
    expect(events).toEqual([
      `${at(0)} prints CUP_KRAFT red Trà Hiên`,
      `${at(1)} prints CUP_PET red Trà Hiên`,
      `${at(2)} prints CUP_PP red Trà Hiên`,
    ]);
  });

  it("gives what is out of sight its print at once, after what is seen", async () => {
    const below = place("BAG_KRAFT_WHITE", false);
    const seen = place("CUP_KRAFT");
    ask();
    await vi.advanceTimersByTimeAsync(10);
    events.length = 0;
    type([below, seen], "Trà");
    await vi.advanceTimersByTimeAsync(1000);
    expect(events).toEqual([
      expect.stringMatching(/prints CUP_KRAFT red Trà$/),
      "wears BAG_KRAFT_WHITE red Trà",
    ]);
  });

  it("waits while the page scrolls", async () => {
    const [cup] = [place("CUP_KRAFT")];
    window.dispatchEvent(new Event("scroll"));
    ask();
    await vi.advanceTimersByTimeAsync(100);
    expect(cup.worn).toBeNull();
    await vi.advanceTimersByTimeAsync(100);
    expect(cup.worn).toBe(keyOf("CUP_KRAFT", SAMPLE));
  });

  it("prints nothing more once the page is left", async () => {
    const shelf = [place("CUP_KRAFT"), place("CUP_PET")];
    ask();
    await vi.advanceTimersByTimeAsync(500);
    events.length = 0;
    type(shelf, "Trà");
    await vi.advanceTimersByTimeAsync(PAUSE + 50);
    leaves.splice(0).forEach((leave) => leave());
    await vi.advanceTimersByTimeAsync(1000);
    expect(events).toEqual([expect.stringMatching(/prints CUP_KRAFT red Trà$/)]);
  });

  it("changes the print without the press where movement is not wanted", async () => {
    still = true;
    const cup = place("CUP_KRAFT");
    type([cup], "Trà");
    await vi.advanceTimersByTimeAsync(1000);
    expect(events).toEqual(["wears CUP_KRAFT red Trà"]);
  });
});
