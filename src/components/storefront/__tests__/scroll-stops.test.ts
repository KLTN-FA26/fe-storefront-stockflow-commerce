import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

import {
  createGestures,
  createScrollStops,
  nearest,
  stopsUpTo,
  type Glide,
  type ScrollStops,
  type Stop,
} from "@/components/storefront/scroll-stops";

/** A page without stops: its first two thousand pixels are to be watched, and what it is on its way to rounded. */
const GLIDE: Glide = {
  most: (y) => (y < 2000 ? 500 : 2000),
  lands: (to, from, way) => {
    const rest = Math.round(to / 200) * 200;
    return (rest - from) * way > 0 ? rest : to;
  },
  turn: (y, way) => y + way * 600,
  reach: () => null,
};

const STOPS: Stop[] = [
  { from: 0, to: 0 },
  { from: 450, to: 450 },
  { from: 950, to: 950 },
  { from: 1700, to: 1700 },
  { from: 2332, to: 2632 },
  { from: 3264, to: 3264 },
];

describe("the stop nearest to a page", () => {
  it("is the one it stands closest to, and anywhere within a section longer than the window that one", () => {
    expect(nearest(STOPS, 640)).toBe(1);
    expect(nearest(STOPS, 760)).toBe(2);
    expect(nearest(STOPS, 2500)).toBe(4);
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
  /** Where exactly the page is, frame by frame, and what the travel says of it. */
  let exact: number | null = null;
  let path: number[] = [];

  const run = (ms: number) => {
    for (let at = 0; at < ms; at += 16) {
      now += 16;
      const due = frames;
      frames = [];
      for (const frame of due) frame(now);
      path.push(exact ?? window.scrollY);
    }
  };
  /** Pixels from frame to frame. */
  const speeds = () => path.slice(1).map((y, index) => y - path[index]!);
  /** The most that changes between two frames, as a share of the fastest. */
  const jolt = () => {
    const all = [0, ...speeds()];
    const most = Math.max(...all.map(Math.abs));
    return Math.max(...all.slice(1).map((each, index) => Math.abs(each - all[index]!))) / most;
  };
  const begin = (all: () => readonly Stop[] = () => STOPS, glide?: Glide) => {
    stops?.dispose();
    stops = createScrollStops({
      stops: all,
      glide,
      cover: (amount) => {
        dark = Math.max(dark, amount);
      },
      placed: (y) => {
        exact = y;
      },
    });
    run(800);
    path = [window.scrollY];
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
    // As the browser does it: on whole pixels, and its event comes when nothing is left to be told.
    vi.spyOn(window, "scrollTo").mockImplementation(((options: ScrollToOptions) =>
      Object.assign(window, {
        scrollY: Math.min(3264, Math.max(0, Math.round(options.top!))),
      })) as unknown as typeof window.scrollTo);
    scroll(0);
    begin();
  });
  afterEach(() => {
    stops?.dispose();
    stops = null;
    vi.restoreAllMocks();
  });

  it("goes one stop a notch, down and up again, and moves with the very first frame", () => {
    for (const next of [450, 950, 1700, 2332]) {
      const before = window.scrollY;
      wheel(100);
      run(16);
      expect(exact).toBeGreaterThan(before);
      run(1600);
      expect(window.scrollY).toBe(next);
    }
    for (const next of [1700, 950, 450, 0]) {
      wheel(-100);
      run(1600);
      expect(window.scrollY).toBe(next);
    }
  });

  it("is on the next screen within a second, unhurried and without creeping in", () => {
    wheel(100);
    let near = 0;
    const start = now;
    while (window.scrollY < 450 && now - start < 3000) {
      run(16);
      if (450 - path.at(-1)! > 450 * 0.05) near = now;
    }
    expect(now - start).toBeGreaterThan(700);
    expect(now - start).toBeLessThan(1000);
    expect(now - near).toBeLessThan(220);
  });

  it("goes one stop for a throw, and one a push of a touchpad", () => {
    for (let notch = 0; notch < 20; notch += 1) {
      wheel(100);
      run(16);
    }
    run(3000);
    expect(window.scrollY).toBe(450);
    for (const delta of push(300)) {
      wheel(delta);
      run(16);
    }
    run(3000);
    expect(window.scrollY).toBe(950);
  });

  it("never stands while a hand keeps turning, only eases at the stops, and rests on one", () => {
    for (let notch = 0; notch < 34; notch += 1) {
      wheel(100);
      run(96);
    }
    // Up to where the text of the long section begins to be read.
    const until = path.findIndex((y) => y > 2300);
    const on = speeds().slice(12, until);
    expect(Math.min(...on)).toBeGreaterThan(Math.max(...on) * 0.1);
    expect(path.some((y) => y > 1700)).toBe(true);
    expect(jolt()).toBeLessThan(0.3);
    run(3000);
    expect(STOPS.some(({ from, to }) => from <= window.scrollY && window.scrollY <= to)).toBe(true);
  });

  it("takes notches one after the other for as many stops", () => {
    for (let notch = 0; notch < 2; notch += 1) {
      wheel(100);
      run(500);
    }
    run(3000);
    expect(window.scrollY).toBe(950);
  });

  it("asks for one frame at a time, and for none once the page is left in the middle of a travel", () => {
    wheel(100);
    run(200);
    expect(frames).toHaveLength(1);
    scroll(700);
    run(100);
    expect(frames).toHaveLength(1);
    stops?.dispose();
    const left = window.scrollY;
    run(3000);
    expect(window.scrollY).toBe(left);
  });

  it("turns round smoothly with the hand in the middle of a move", () => {
    wheel(100);
    run(300);
    const reached = exact!;
    expect(reached).toBeGreaterThan(100);
    wheel(-100);
    run(32);
    expect(Math.abs(exact! - reached)).toBeLessThan(30);
    run(2000);
    expect(window.scrollY).toBe(0);
    expect(jolt()).toBeLessThan(0.35);
  });

  it("glides through a section longer than the window by what the wheel turned, and stands at its edge", () => {
    scroll(2332);
    run(1000);
    path = [window.scrollY];
    expect(wheel(100)).toBe(true);
    run(32);
    // No jump by a whole notch.
    expect(window.scrollY).toBeLessThan(2360);
    run(1000);
    expect(window.scrollY).toBe(2432);
    wheel(100);
    run(1000);
    expect(window.scrollY).toBe(2532);
    expect(jolt()).toBeLessThan(0.35);
    wheel(100);
    run(1500);
    expect(window.scrollY).toBe(2632);
    wheel(100);
    run(1500);
    expect(window.scrollY).toBe(3264);
  });

  it("never runs away with a long section's text, however hard the wheel is thrown", () => {
    scroll(1900);
    run(1000);
    path = [window.scrollY];
    for (let notch = 0; notch < 6; notch += 1) {
      wheel(400);
      run(16);
    }
    run(200);
    // No faster than it is there to be read.
    expect(Math.max(...speeds())).toBeLessThan(1500 * 0.016 * 1.1);
  });

  it("is led through a long section by a hand that keeps turning without a stand at either edge", () => {
    scroll(1700);
    run(1000);
    path = [window.scrollY];
    while (window.scrollY < 3000 && path.length < 400) {
      wheel(100);
      run(96);
    }
    expect(window.scrollY).toBeGreaterThanOrEqual(3000);
    const on = speeds().slice(4, -1);
    expect(Math.min(...on)).toBeGreaterThan(3);
    expect(jolt()).toBeLessThan(0.35);
    run(2000);
    expect(window.scrollY).toBe(3264);
  });

  it("does not read on by what is left of the push that led to a long section", () => {
    scroll(1700);
    run(1000);
    for (const delta of push(300)) {
      wheel(delta);
      run(16);
    }
    run(1000);
    expect(window.scrollY).toBe(2332);
  });

  it("leave a key alone that a menu has used, or that is meant for a dialog", () => {
    const taken = new KeyboardEvent("keydown", { key: "ArrowDown", cancelable: true });
    taken.preventDefault();
    const seen = vi.spyOn(taken, "preventDefault");
    window.dispatchEvent(taken);
    expect(seen).not.toHaveBeenCalled();
    document.body.setAttribute("data-scroll-locked", "1");
    const locked = new KeyboardEvent("keydown", { key: "ArrowDown", cancelable: true });
    window.dispatchEvent(locked);
    document.body.removeAttribute("data-scroll-locked");
    expect(locked.defaultPrevented).toBe(false);
  });

  it("goes a stop on for a key, which the browser then leaves alone", () => {
    const event = new KeyboardEvent("keydown", { key: "PageDown", cancelable: true });
    window.dispatchEvent(event);
    expect(event.defaultPrevented).toBe(true);
    run(1500);
    expect(window.scrollY).toBe(450);
  });

  it("goes to the foot of a page that has grown since, and stands there still when it grows again", () => {
    scroll(2632);
    run(1000);
    const grown = STOPS.with(-1, { from: 3200, to: 3200 });
    let all = STOPS;
    begin(() => all);
    all = grown;
    wheel(100);
    run(2000);
    expect(window.scrollY).toBe(3200);
    all = STOPS;
    stops!.refit();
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

  it("goes through a section only a little longer than the window with one notch from its top", () => {
    begin(() => STOPS.with(4, { from: 2332, to: 2400 }));
    scroll(2332);
    run(1000);
    expect(wheel(120)).toBe(true);
    run(1500);
    expect(window.scrollY).toBe(2400);
  });

  it("stands where a link leads in a long section's last window until a hand is on it again", () => {
    scroll(2632);
    run(1000);
    stops!.visit(2900);
    run(2000);
    expect(window.scrollY).toBe(2900);
    // What stands above it has grown, and the browser keeps its place on it.
    scroll(2960);
    run(2000);
    expect(window.scrollY).toBe(2960);
    stops!.refit();
    expect(window.scrollY).toBe(2960);
    wheel(100);
    run(1500);
    expect(window.scrollY).toBe(3264);
  });

  it("has the dark of a jump over in under a second by the clock, however few frames there are", () => {
    stops!.visit(3264);
    run(16);
    for (let frame = 0; frame < 4; frame += 1) {
      now += 240;
      run(1);
    }
    dark = 0;
    run(16);
    expect(dark).toBe(0);
    expect(window.scrollY).toBe(3264);
  });

  describe("that glides", () => {
    beforeEach(() => {
      Object.defineProperty(document.documentElement, "scrollHeight", {
        configurable: true,
        value: 3264 + window.innerHeight,
      });
      begin(() => [], GLIDE);
    });
    afterEach(() => {
      Reflect.deleteProperty(document.documentElement, "scrollHeight");
    });

    it("moves with the first frame and rests in one movement, where that had better be", () => {
      wheel(120);
      run(16);
      expect(exact).toBeGreaterThan(0);
      run(1500);
      expect(window.scrollY).toBe(200);
      expect(speeds().every((speed) => speed >= 0)).toBe(true);
      expect(jolt()).toBeLessThan(0.35);
    });

    it("never stands for a hand that turns, never goes faster than it may, and runs out soon", () => {
      for (let notch = 0; notch < 40; notch += 1) {
        wheel(120);
        run(96);
      }
      const on = speeds().slice(12);
      expect(Math.min(...on)).toBeGreaterThan(5);
      expect(Math.max(...speeds().slice(0, 200))).toBeLessThanOrEqual(500 * 0.0161);
      const at = path.findIndex((y) => y > 1900);
      expect(at).toBe(-1);
      const before = path.length;
      run(3000);
      const ran = path.slice(before).findIndex((y) => y === path.at(-1));
      expect(ran * 16).toBeLessThan(1100);
      expect(jolt()).toBeLessThan(0.3);
    });

    it("goes no further for a throw than it can run out in a moment", () => {
      for (let notch = 0; notch < 30; notch += 1) wheel(120);
      run(2500);
      expect(window.scrollY).toBeLessThanOrEqual(400);
      expect(window.scrollY).toBeGreaterThan(150);
    });

    it("answers a hand that turns back at once, without what was asked before", () => {
      for (let notch = 0; notch < 8; notch += 1) {
        wheel(120);
        run(96);
      }
      const reached = exact!;
      wheel(-120);
      run(160);
      expect(speeds().at(-1)).toBeLessThan(0);
      run(2000);
      expect(window.scrollY).toBeLessThan(reached);
      expect(jolt()).toBeLessThan(0.4);
    });

    it("waits softly where the way on is not ready", () => {
      let bound: number | null = 300;
      begin(() => [], { ...GLIDE, reach: () => bound });
      for (let notch = 0; notch < 20; notch += 1) {
        wheel(120);
        run(96);
      }
      expect(exact ?? window.scrollY).toBeCloseTo(300, 0);
      bound = null;
      wheel(120);
      run(1500);
      expect(window.scrollY).toBe(400);
      expect(jolt()).toBeLessThan(0.35);
    });

    it("never goes past the way that is ready, though it had better rest behind it", () => {
      begin(() => [], { ...GLIDE, reach: () => 330 });
      for (let notch = 0; notch < 8; notch += 1) {
        wheel(120);
        run(96);
      }
      run(2500);
      expect(Math.max(...path)).toBeLessThan(331);
      expect(window.scrollY).toBe(330);
    });

    it("stands where the scrollbar has left it until the way to a better place is ready", () => {
      let bound: number | null = 330;
      begin(() => [], { ...GLIDE, reach: () => bound });
      scroll(330);
      path = [330];
      run(1500);
      expect(new Set(path)).toEqual(new Set([330]));
      bound = null;
      run(1500);
      expect(window.scrollY).toBe(400);
      expect(jolt()).toBeLessThan(0.35);
    });

    it("goes on to where it had better rest when the scrollbar has left it, and stays where a link has", () => {
      scroll(330);
      path = [330];
      run(1500);
      expect(window.scrollY).toBe(400);
      expect(jolt()).toBeLessThan(0.35);
      stops!.visit(730);
      run(2500);
      expect(window.scrollY).toBe(730);
    });

    it("comes up out of a faster stretch in one movement, to the place it was sent to", () => {
      scroll(2700);
      stops!.still();
      run(300);
      path = [window.scrollY];
      for (let notch = 0; notch < 9; notch += 1) {
        wheel(-120);
        run(32);
      }
      const sent = path.length;
      run(3000);
      const on = speeds().slice(sent);
      const rest = on.findIndex((speed) => speed === 0);
      expect(rest * 16).toBeLessThan(1500);
      // It never creeps: once it has let go of its speed it is there.
      const slow = on.slice(0, rest).filter((speed) => Math.abs(speed) < 0.6).length;
      expect(slow * 16).toBeLessThan(260);
      expect(window.scrollY % 200).toBe(0);
    });

    it("is led on by what a hand had asked for before it could follow", () => {
      stops!.push(200);
      run(16);
      expect(exact).toBeGreaterThan(0);
      run(2000);
      expect(window.scrollY).toBe(200);
      expect(jolt()).toBeLessThan(0.35);
    });

    it("turns a page for a key", () => {
      window.dispatchEvent(new KeyboardEvent("keydown", { key: " ", cancelable: true }));
      run(3000);
      expect(window.scrollY).toBe(600);
    });
  });
});
