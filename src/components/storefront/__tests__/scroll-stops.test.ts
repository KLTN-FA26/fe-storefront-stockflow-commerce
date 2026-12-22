import { afterEach, describe, expect, it, vi } from "vitest";

import {
  ease,
  Hand,
  onward,
  restFor,
  startScrollStops,
  stopsOf,
} from "@/components/storefront/scroll-stops";

const ROOM = 600;
const screen = (top: number, height = ROOM) => ({ top, height });

/** Three screens, a text of 1500, then the last links with the footer. */
const SECTIONS = [screen(0), screen(600), screen(1200), screen(1800, 1500), screen(3300, 150)];
const END = 3300;
const STOPS = stopsOf(SECTIONS, ROOM, END);

describe("stopsOf", () => {
  it("gives a screen one place and a text all the way down it", () => {
    expect(STOPS).toEqual([
      { from: 0, to: 0 },
      { from: 600, to: 600 },
      { from: 1200, to: 1200 },
      { from: 1800, to: 2700 },
      { from: 3300, to: 3300 },
    ]);
  });

  it("takes the last links and the footer as one screen when they differ by a few pixels", () => {
    expect(stopsOf([screen(0), screen(600, 150)], ROOM, 612)).toEqual([
      { from: 0, to: 0 },
      { from: 612, to: 612 },
    ]);
  });

  it("ends at the foot of the page when no section does", () => {
    expect(stopsOf([screen(0)], ROOM, 400).at(-1)).toEqual({ from: 400, to: 400 });
  });
});

describe("onward", () => {
  it("goes to the next screen, and into a text at the edge it comes from", () => {
    expect(onward(STOPS, 600, 1)).toBe(1200);
    expect(onward(STOPS, 1200, 1)).toBe(1800);
    expect(onward(STOPS, 3300, -1)).toBe(2700);
    expect(onward(STOPS, 700, -1)).toBe(600);
  });

  it("has nowhere to go past the ends", () => {
    expect(onward(STOPS, 0, -1)).toBeNull();
    expect(onward(STOPS, END, 1)).toBeNull();
  });
});

describe("restFor", () => {
  it("goes on the way the key went, and to the nearer screen when no key did it", () => {
    expect(restFor(STOPS, 640, 1, ROOM)).toBe(1200);
    expect(restFor(STOPS, 1160, -1, ROOM)).toBe(600);
    expect(restFor(STOPS, 640, 0, ROOM)).toBe(600);
  });

  it("takes a screen passed by a hair for the one that was meant", () => {
    expect(restFor(STOPS, 615, 1, ROOM)).toBe(600);
  });

  it("leaves a reader alone within a text", () => {
    expect(restFor(STOPS, 2222, 1, ROOM)).toBe(2222);
    expect(restFor(STOPS, 2222, 0, ROOM)).toBe(2222);
  });
});

describe("Hand", () => {
  const feelAll = (steps: readonly [at: number, delta: number][]) => {
    const hand = new Hand();
    return steps.map(([at, delta]) => hand.feel(delta, at));
  };

  it("takes one notch for a gesture, and the next one after a pause for another", () => {
    const felt = feelAll([
      [0, 100],
      [60, 100],
      [400, 100],
    ]);
    expect(felt.map(({ fresh }) => fresh)).toEqual([true, false, true]);
  });

  it("does not take a finger laid down for a gesture", () => {
    expect(feelAll([[0, 1], [16, 1]]).some(({ fresh }) => fresh)).toBe(false); // prettier-ignore
  });

  it("knows a thrown touchpad running on from a hand that keeps turning", () => {
    const run = Array.from({ length: 120 }, (_, step) => step * 16);
    const thrown = feelAll(run.map((at) => [at, Math.max(1, Math.round(160 * 0.95 ** (at / 16)))]));
    const turning = feelAll(run.map((at) => [at, 40]));
    expect(thrown.filter(({ fresh }) => fresh)).toHaveLength(1);
    expect(thrown.some(({ pushing }) => pushing)).toBe(false);
    expect(turning.at(-1)?.pushing).toBe(true);
  });

  it("feels the hand turn round at once", () => {
    expect(feelAll([[0, 100], [50, -100]]).at(-1)?.fresh).toBe(true); // prettier-ignore
  });
});

describe("ease", () => {
  it("sets off softly, never turns back and never passes the mark", () => {
    const way = Array.from({ length: 101 }, (_, step) => ease(step / 100));
    expect(way[0]).toBe(0);
    expect(way[3]).toBeLessThan(0.01);
    expect(way.at(-1)).toBe(1);
    way.slice(1).forEach((place, index) => expect(place).toBeGreaterThanOrEqual(way[index]!));
  });
});

describe("startScrollStops", () => {
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.restoreAllMocks();
    document.body.innerHTML = "";
  });

  it("goes all the way to the foot of a page whose footer grew after it was opened", () => {
    vi.useFakeTimers();
    let y = 0;
    let footer = 426;
    vi.stubGlobal("matchMedia", () => ({ matches: false }));
    vi.stubGlobal("innerHeight", ROOM);
    vi.stubGlobal("scrollTo", ({ top }: { top: number }) => (y = top));
    vi.spyOn(window, "scrollY", "get").mockImplementation(() => y);
    vi.spyOn(document.documentElement, "scrollHeight", "get").mockImplementation(
      () => ROOM + 174 + footer,
    );
    document.body.innerHTML =
      "<main><section data-stop></section><section data-stop></section></main>";
    document.querySelectorAll("section").forEach((section, index) => {
      section.getBoundingClientRect = () =>
        ({ top: index * ROOM - y, height: index ? 174 : ROOM }) as DOMRect;
    });
    const end = startScrollStops(document.querySelector("main")!);
    footer = 446;
    const notch = new WheelEvent("wheel", { deltaY: 100, bubbles: true, cancelable: true });
    document.querySelector("section")!.dispatchEvent(notch);
    vi.advanceTimersByTime(2000);
    expect(y).toBe(20 + ROOM);
    end();
  });
});
