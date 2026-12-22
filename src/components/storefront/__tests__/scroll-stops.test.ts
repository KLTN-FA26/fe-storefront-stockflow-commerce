import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createGestures,
  createScrollStops,
  dolly,
  stopFor,
  stopsUpTo,
  travelTime,
  type ScrollStops,
  type Stop,
} from "@/components/storefront/scroll-stops";

const STOPS: Stop[] = [
  { from: 0, to: 0 },
  { from: 450, to: 450, takes: 2 },
  { from: 950, to: 950, takes: 1.4 },
  { from: 1700, to: 1700 },
  { from: 2332, to: 2632 },
  { from: 3264, to: 3264 },
];

describe("the stop a page goes to", () => {
  it("is the next one the way the hand goes", () => {
    expect(stopFor(STOPS, 0, 1)).toBe(1);
    expect(stopFor(STOPS, 550, 1)).toBe(2);
    expect(stopFor(STOPS, 850, -1)).toBe(1);
    expect(stopFor(STOPS, 3264, 1)).toBe(5);
    expect(stopFor(STOPS, 0, -1)).toBe(0);
  });

  it("is the nearest when no hand moved it, and anywhere within a section longer than the window", () => {
    expect(stopFor(STOPS, 640, 0)).toBe(1);
    expect(stopFor(STOPS, 760, 0)).toBe(2);
    expect(stopFor(STOPS, 2500, 0)).toBe(4);
  });
});

describe("a page's stops", () => {
  it("end where the page ends, and a last screen just short of it is that end", () => {
    expect(
      stopsUpTo(1500, [
        { from: 0, to: 0 },
        { from: 1480, to: 1480 },
      ]),
    ).toEqual([
      { from: 0, to: 0 },
      { from: 1500, to: 1500 },
    ]);
    expect(stopsUpTo(1500, [{ from: 0, to: 700 }]).at(-1)).toEqual({ from: 1500, to: 1500 });
  });
});

describe("the travel", () => {
  it("takes a stop's own time both ways, about a second for a page, less for a part of the way", () => {
    expect(travelTime(STOPS, 0, 1)).toBe(2);
    expect(travelTime(STOPS, 450, 0)).toBe(2);
    expect(travelTime(STOPS, 950, 3)).toBeCloseTo(1.1);
    expect(travelTime(STOPS, 400, 1)).toBeLessThan(1.2);
  });

  it("sets off at the page's own speed, ends at a stand and only turns back where the hand has turned", () => {
    for (const start of [0, 0.4, 1.5]) {
      expect(dolly(0, start)).toBe(0);
      expect(dolly(1, start)).toBeCloseTo(1);
      for (let p = 0.02; p <= 1; p += 0.02)
        expect(dolly(p, start)).toBeGreaterThanOrEqual(dolly(p - 0.02, start) - 1e-9);
      expect(1 - dolly(0.97, start)).toBeLessThan(0.002);
    }
    expect(dolly(0.03, -1)).toBeLessThan(0);
    expect(dolly(1, -1)).toBeCloseTo(1);
  });

  it("is never much faster than it is on the whole", () => {
    for (let p = 0.02; p <= 1; p += 0.02)
      expect((dolly(p) - dolly(p - 0.02)) / 0.02).toBeLessThan(1.6);
  });
});

/** What a touchpad sends for one push: up to its height at once, then running out by itself for a second. */
function push(height: number): number[] {
  const deltas = [0.25, 0.6, 0.9].map((share) => Math.round(height * share));
  for (let delta = height; delta >= 1; delta *= 0.945) deltas.push(Math.max(1, Math.round(delta)));
  return deltas;
}

describe("a gesture", () => {
  const told = (deltas: readonly number[], every: number, from = 0) => {
    const gesture = createGestures();
    return deltas.map((delta, index) => gesture(from + index * every, delta));
  };

  it("is one push of a touchpad, whatever runs out after it", () => {
    for (const height of [40, 120, 400]) {
      const kinds = told(push(height), 14);
      expect(kinds[0]).toBe("new");
      expect(kinds.slice(20)).not.toContain("new");
      expect(kinds.slice(20)).not.toContain("turning");
    }
  });

  it("is a new push into what runs out of the last", () => {
    const first = push(120).slice(0, 45);
    expect(told([...first, ...push(120)], 14).slice(45, 52)).toContain("new");
  });

  it("goes on while a hand keeps turning", () => {
    const kinds = told(Array<number>(40).fill(100), 60);
    expect(kinds[0]).toBe("new");
    expect(kinds.slice(5).every((kind) => kind === "turning")).toBe(true);
  });
});

describe("a page under a hand", () => {
  let now = 0;
  let frames: ((at: number) => void)[] = [];
  let stops: ScrollStops | null = null;
  let dark = 0;

  const run = (ms: number) => {
    for (let at = 0; at < ms; at += 16) {
      now += 16;
      const due = frames;
      frames = [];
      for (const frame of due) frame(now);
    }
  };
  const wheel = (deltaY: number, more: WheelEventInit = {}) => {
    const event = new WheelEvent("wheel", { deltaY, cancelable: true, ...more });
    Object.defineProperty(event, "timeStamp", { value: now });
    window.dispatchEvent(event);
    if (!event.defaultPrevented) scroll(window.scrollY + deltaY);
    return event.defaultPrevented;
  };
  const scroll = (y: number) => {
    Object.assign(window, { scrollY: Math.min(3264, Math.max(0, y)) });
    window.dispatchEvent(new Event("scroll"));
  };

  beforeEach(() => {
    now = 1000;
    frames = [];
    dark = 0;
    vi.spyOn(performance, "now").mockImplementation(() => now);
    vi.spyOn(window, "requestAnimationFrame").mockImplementation((frame) => frames.push(frame));
    vi.spyOn(window, "cancelAnimationFrame").mockImplementation((id) => {
      frames = frames.filter((_, index) => index !== id - 1);
    });
    vi.spyOn(window, "scrollTo").mockImplementation(((options: ScrollToOptions) =>
      scroll(Math.round(options.top!))) as typeof window.scrollTo);
    scroll(0);
    stops = createScrollStops({
      stops: () => STOPS,
      cover: (amount) => {
        dark = Math.max(dark, amount);
      },
    });
    run(800);
  });
  afterEach(() => {
    stops?.dispose();
    vi.restoreAllMocks();
  });

  it("goes one stop a notch, down and up again, and sets off at once", () => {
    for (const next of [450, 950, 1700, 2332]) {
      const before = window.scrollY;
      wheel(100);
      run(50);
      expect(window.scrollY).toBeGreaterThan(before);
      run(2800);
      expect(window.scrollY).toBe(next);
    }
    for (const next of [1700, 950, 450, 0]) {
      wheel(-100);
      run(2800);
      expect(window.scrollY).toBe(next);
    }
  });

  it("goes one stop however hard it is thrown, and one a push of a touchpad", () => {
    for (let notch = 0; notch < 30; notch += 1) {
      wheel(100);
      run(25);
    }
    run(4000);
    expect(window.scrollY).toBe(450);
    for (const delta of push(300)) {
      wheel(delta);
      run(14);
    }
    run(4000);
    expect(window.scrollY).toBe(950);
  });

  it("rests at every stop on the way of a hand that keeps turning", () => {
    const rests: number[] = [];
    let same = 0;
    let last = -1;
    for (let notch = 0; notch < 160; notch += 1) {
      wheel(100);
      run(64);
      same = window.scrollY === last ? same + 64 : 0;
      last = window.scrollY;
      if (same >= 384 && rests.at(-1) !== last) rests.push(last);
    }
    expect(rests.slice(0, 4)).toEqual([450, 950, 1700, 2332]);
  });

  it("asks for one frame at a time, and for none once the page is left in the middle of a travel", () => {
    wheel(100);
    run(400);
    expect(frames).toHaveLength(1);
    scroll(700);
    run(400);
    expect(frames).toHaveLength(1);
    stops?.dispose();
    const left = window.scrollY;
    run(3000);
    expect(window.scrollY).toBe(left);
  });

  it("turns round smoothly with the hand in the middle of a move", () => {
    wheel(100);
    run(900);
    const reached = window.scrollY;
    expect(reached).toBeGreaterThan(100);
    wheel(-100);
    run(32);
    expect(Math.abs(window.scrollY - reached)).toBeLessThan(20);
    run(3000);
    expect(window.scrollY).toBe(0);
  });

  it("leaves a section longer than the window to itself until its edge", () => {
    scroll(2332);
    run(1000);
    expect(wheel(100)).toBe(false);
    expect(wheel(100)).toBe(false);
    expect(wheel(100)).toBe(true);
    expect(window.scrollY).toBe(2632);
    run(3000);
    expect(window.scrollY).toBe(2632);
    wheel(100);
    run(2000);
    expect(window.scrollY).toBe(3264);
  });

  it("goes to the foot of a page that has grown since, and stands there still when it grows again", () => {
    scroll(2632);
    run(1000);
    const grown = STOPS.with(-1, { from: 3200, to: 3200 });
    stops?.dispose();
    let all = STOPS;
    stops = createScrollStops({ stops: () => all });
    run(1000);
    all = grown;
    wheel(100);
    run(2000);
    expect(window.scrollY).toBe(3200);
    all = STOPS;
    stops.refit();
    expect(window.scrollY).toBe(3264);
  });

  it("moves nothing on the next page once this one is left", () => {
    scroll(1700);
    run(1000);
    stops!.dispose();
    scroll(0);
    stops!.refit();
    stops!.still();
    stops!.visit(950);
    run(1000);
    expect(window.scrollY).toBe(0);
  });

  it("leaves a page without stops alone", () => {
    stops?.dispose();
    scroll(777);
    stops = createScrollStops({ stops: () => [] });
    expect(wheel(100)).toBe(false);
    run(1000);
    expect(window.scrollY).toBe(877);
  });

  it("does not touch zooming, and leaves the page's ends to the browser", () => {
    expect(wheel(100, { ctrlKey: true })).toBe(false);
    scroll(0);
    run(1000);
    expect(wheel(-100)).toBe(false);
    scroll(3264);
    run(1000);
    expect(wheel(100)).toBe(false);
  });

  it("brings a page set by the scrollbar to a stop, and jumps through the dark", () => {
    scroll(1600);
    run(1800);
    expect(window.scrollY).toBe(1700);
    stops!.visit(2332);
    run(400);
    expect(window.scrollY).toBeGreaterThan(1700);
    run(1400);
    expect(window.scrollY).toBe(2332);
    expect(dark).toBe(0);
    stops!.visit(450);
    run(1800);
    expect(window.scrollY).toBe(450);
    expect(dark).toBe(1);
  });
});
