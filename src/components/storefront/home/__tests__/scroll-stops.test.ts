import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import { carried, createScrollStops, stopFor, travelTime, type Stop } from "../scroll-stops";

const STOPS: Stop[] = [
  { from: 0, to: 0, slow: true },
  { from: 450, to: 450, slow: true },
  { from: 950, to: 950, slow: true },
  { from: 1700, to: 1700 },
  { from: 2332, to: 2632 },
  { from: 3264, to: 3264 },
];

describe("the stop a page is brought to", () => {
  it("lies the way the hand was going, however little it moved", () => {
    expect(stopFor(STOPS, 550, 1)).toBe(2);
    expect(stopFor(STOPS, 850, -1)).toBe(1);
    expect(stopFor(STOPS, 1690, -1)).toBe(2);
    expect(stopFor(STOPS, 3264, 1)).toBe(5);
    expect(stopFor(STOPS, 20, -1)).toBe(0);
  });

  it("is the one it stands on for a trembling hand, and the nearest when no hand moved it", () => {
    expect(stopFor(STOPS, 456, 1)).toBe(1);
    expect(stopFor(STOPS, 640, 0)).toBe(1);
    expect(stopFor(STOPS, 760, 0)).toBe(2);
  });

  it("is anywhere within a section longer than the window", () => {
    expect(stopFor(STOPS, 2500, 1)).toBe(4);
    expect(stopFor(STOPS, 2700, 1)).toBe(5);
    expect(stopFor(STOPS, 2300, -1)).toBe(3);
  });
});

describe("the travel", () => {
  it("takes 450 to 650 ms for a page, and longer only through the film", () => {
    for (const to of [1700, 2332, 3264]) {
      expect(travelTime(STOPS, to - 600, to)).toBeGreaterThanOrEqual(0.45);
      expect(travelTime(STOPS, to - 600, to)).toBeLessThanOrEqual(0.65);
    }
    expect(travelTime(STOPS, 550, 950)).toBeGreaterThan(0.9);
  });

  it("sets off at the hand's speed, ends at a stand and never turns back", () => {
    for (const start of [0, 1, 2.4]) {
      expect([carried(0, start), carried(1, start)]).toEqual([0, 1]);
      for (let p = 0.02; p <= 1; p += 0.02)
        expect(carried(p, start)).toBeGreaterThanOrEqual(carried(p - 0.02, start) - 1e-9);
    }
  });
});

describe("a page under a hand", () => {
  let now = 0;
  let frames: ((at: number) => void)[] = [];
  let stop: (() => void) | null = null;

  const run = (ms: number) => {
    for (let at = 0; at < ms; at += 16) {
      now += 16;
      const due = frames;
      frames = [];
      for (const frame of due) frame(now);
    }
  };
  const wheel = (deltaY: number) => {
    window.dispatchEvent(new WheelEvent("wheel", { deltaY }));
    scroll(window.scrollY + deltaY);
  };
  const scroll = (y: number) => {
    Object.assign(window, { scrollY: Math.min(3264, Math.max(0, y)) });
    window.dispatchEvent(new Event("scroll"));
  };

  beforeEach(() => {
    now = 0;
    frames = [];
    vi.spyOn(performance, "now").mockImplementation(() => now);
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((frame) => frames.push(frame));
    vi.spyOn(window, "scrollTo").mockImplementation(((options: ScrollToOptions) =>
      scroll(Math.round(options.top!))) as typeof window.scrollTo);
    scroll(0);
    const stops = createScrollStops({ stops: () => STOPS });
    stop = stops.dispose;
    run(400);
  });
  afterEach(() => {
    stop?.();
    vi.restoreAllMocks();
  });

  it("goes on to the next stop after one notch, down and up again", () => {
    for (const next of [450, 950, 1700, 2332]) {
      wheel(100);
      run(1800);
      expect(window.scrollY).toBe(next);
    }
    for (const next of [1700, 950, 450, 0]) {
      wheel(-100);
      run(1800);
      expect(window.scrollY).toBe(next);
    }
  });

  it("turns at once with the hand and never holds it up", () => {
    wheel(100);
    run(500);
    const reached = window.scrollY;
    expect(reached).toBeGreaterThan(100);
    wheel(-100);
    run(60);
    expect(window.scrollY).toBe(reached - 100);
    run(1500);
    expect(window.scrollY).toBe(0);
  });

  it("does not interfere with a steady wheel", () => {
    for (let notch = 1; notch <= 20; notch += 1) {
      wheel(100);
      run(64);
      expect(window.scrollY).toBe(notch * 100);
    }
  });

  it("ends a small touchpad's push, and a jump of the page's own, on a stop", () => {
    for (let push = 30; push > 1; push *= 0.9) {
      wheel(push);
      run(16);
    }
    run(1800);
    expect(window.scrollY).toBe(450);
    scroll(1600);
    run(1800);
    expect(window.scrollY).toBe(1700);
  });
});
