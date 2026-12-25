import { describe, expect, it } from "vitest";

import { APP_ROUTES, STORE_ROUTES } from "@/constants";

import { LANDING_ASSETS } from "../../data/landing-assets";
import {
  ARRIVES,
  eased,
  ENDS,
  filmAt,
  JOURNEY_SPAN,
  leanAt,
  PLACES,
  placeAt,
  placeFor,
  restAt,
  STARTS,
  STOPS,
  stepAt,
  TOLD,
  wordsOf,
} from "../../journey/reel";
import { createPlayer, type Moment } from "../../journey/player";
import { STAGES } from "../../journey/stages";
import { quoteTarget } from "../quote-target";

describe("the journey's stages", () => {
  it("tells five stages, each with a headline and one fact where its picture has room, never twice at one place", () => {
    expect(STAGES.map((stage) => stage.id)).toEqual([
      "design",
      "papers",
      "print",
      "warehouse",
      "truck",
    ]);
    const words = STAGES.flatMap((stage) => stage.words);
    for (const { lines, fact } of words) {
      expect(lines.length).toBeGreaterThan(1);
      expect(fact).not.toBe("");
    }
    expect(new Set(words.map(({ at }) => at)).size).toBe(words.length);
    for (const { plate } of STAGES)
      expect(LANDING_ASSETS[plate].src).toMatch(/^\/landing\/(plates|real)\//);
  });
});

describe("the journey's film", () => {
  it("goes through the plant and the warehouse in the order the goods do, and into a product's ink", () => {
    expect(PLACES.map((place) => place.id)).toEqual([
      ...["counter", "design", "flat", "quote", "signed"],
      ...["print", "warehouse", "dock", "shelf", "price", "ink"],
    ]);
    const steps = PLACES.map((place) => place.step);
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
  });

  it("gives every place and every way a stretch of the scroll of its own", () => {
    for (let index = 1; index < PLACES.length; index += 1) {
      expect(ARRIVES[index]!).toBeGreaterThan(ARRIVES[index - 1]!);
      expect(ENDS[index]!).toBeGreaterThan(STARTS[index]!);
      const ways = STARTS[index]! - ENDS[index - 1]!;
      // From the products to what they cost only words change.
      expect(ways).toBeGreaterThanOrEqual(PLACES[index]!.id === "price" ? 1 : 4);
      expect(ways).toBeLessThanOrEqual(5.5);
    }
    expect([eased(0), eased(1)]).toEqual([0, 1]);
  });

  it("names a stage once its picture is taking over, never while the last one's still stands", () => {
    for (const id of ["design", "quote", "print", "warehouse", "dock", "shelf"] as const) {
      const { index, from, there } = placeAt(id);
      expect(stepAt(from)).toBe(PLACES[index - 1]!.step);
      expect(stepAt(there)).toBe(PLACES[index]!.step);
    }
  });

  it("shows one moment of the film for a point of the scroll, and stands still on every place", () => {
    expect(filmAt(0)).toBe(0);
    expect(filmAt(JOURNEY_SPAN)).toBe(ARRIVES.at(-1));
    let last = 0;
    for (let at = 0; at <= JOURNEY_SPAN; at += 0.05) {
      expect(filmAt(at)).toBeGreaterThanOrEqual(last);
      last = filmAt(at);
    }
    PLACES.forEach((_, index) => {
      expect(filmAt(STARTS[index]! + 0.001)).toBe(ARRIVES[index]);
      expect(filmAt(ENDS[index]! - 0.001)).toBe(ARRIVES[index]);
      expect(placeFor(ENDS[index]!)).toBe(index);
    });
    expect(leanAt(STOPS[4]! - 2, 4)).toBe(0);
    expect(leanAt(STOPS[4]!, 4)).toBeCloseTo(0.5);
    expect(leanAt(STOPS[4]! + 2, 4)).toBe(1);
  });

  it("leads a name on the rail to the middle of a place's room, with room to lean in on it either way", () => {
    STOPS.forEach((stop, index) => {
      expect(filmAt(stop)).toBe(ARRIVES[index]);
      expect(filmAt(ENDS[index]! + 0.2)).toBeGreaterThanOrEqual(ARRIVES[index]!);
      if (index > 0) expect(filmAt(STARTS[index]! - 0.2)).toBeLessThan(ARRIVES[index]!);
    });
  });

  it("moves the picture by about as much with every notch of the wheel, down and up again", () => {
    for (const way of [1, -1]) {
      const moved: number[] = [];
      let at = way > 0 ? 0 : JOURNEY_SPAN;
      while (way > 0 ? at < JOURNEY_SPAN - 1 : at > 1) {
        const next = restAt(at + way, at + way * 0.55, way);
        moved.push(Math.abs(filmAt(next) - filmAt(at)));
        at = next;
      }
      const middle = [...moved].sort((a, b) => a - b)[moved.length >> 1]!;
      expect(Math.min(...moved)).toBeGreaterThan(middle * 0.35);
      expect(Math.max(...moved)).toBeLessThan(middle * 1.6);
      expect(moved.length).toBeGreaterThan(40);
      expect(moved.length).toBeLessThan(50);
    }
  });

  it("never leaves words half gone or half come", () => {
    const price = [TOLD.price.go[0], TOLD.price.come[1]];
    for (const { id, way } of PLACES.slice(1, -1)) {
      if (!way && id !== "price") continue;
      const { from, leaves } = placeAt(id);
      const { go, come } = wordsOf(id);
      // Beside the products only words change: nor is there a moment to stay without any.
      const [parts, begins, takes] = way ? [[go, come], from, way] : [[price], leaves, 1];
      for (const [first, last] of parts)
        for (const direction of [1, -1])
          for (let to = 0; to <= JOURNEY_SPAN; to += 0.05) {
            const now = filmAt(restAt(to, to - direction * 0.45, direction));
            const share = (now - begins) / takes;
            expect(share > Math.max(0, first!) + 0.002 && share < last! - 0.002).toBe(false);
          }
    }
  });

  it("ends a run-out on a picture that stands, or at least on one that is not half another", () => {
    for (const way of [1, -1]) {
      for (let to = 0; to <= JOURNEY_SPAN; to += 0.05) {
        const from = to - way * 0.9;
        const rest = restAt(to, from, way);
        // Never back past where the page is by then, nor far from where the hand has sent it.
        expect((rest - from) * way).toBeGreaterThan(0);
        expect(Math.abs(rest - to)).toBeLessThan(1);
        expect(restAt(rest, rest, way)).toBeCloseTo(rest);
      }
    }
    // Close before a place it goes on to it, close past it the page stays; further off it is let be.
    expect(filmAt(restAt(STARTS[5]! - 0.5, STARTS[5]! - 1, 1))).toBe(ARRIVES[5]);
    expect(filmAt(restAt(ENDS[5]! + 0.4, ENDS[5]! - 0.4, 1))).toBe(ARRIVES[5]);
    expect(restAt(ENDS[5]! + 0.7, ENDS[5]! + 0.2, 1)).toBe(ENDS[5]! + 0.7);
  });
});

/** A hand on the page: the scroll in notches, and what the player shows for it, sixty times a second. */
function watch({
  loaded = () => true,
  at = 0,
}: { loaded?: (place: number, waited: boolean) => boolean; at?: number } = {}) {
  const hand = { at };
  const seen: Moment[] = [];
  const player = createPlayer({
    scrolled: () => hand.at,
    // The stage's foot leaves the window one screen after the film's end.
    seen: () => hand.at < JOURNEY_SPAN + 7,
    loaded,
    show: (moment) => {
      if (moment.hold !== null) hand.at = moment.hold;
      seen.push(moment);
    },
  });
  const run = (seconds: number, fps = 60) => {
    for (let frame = 0; frame < seconds * fps; frame += 1) player.tick(1 / fps);
  };
  run(0.1);
  return { hand, seen, player, run };
}

/** The nearest the film came to each place, as a share of the way there. */
const settled = (seen: readonly Moment[]) =>
  PLACES.map((place, index) => {
    const way = index === 0 ? 1 : ARRIVES[index]! - ARRIVES[index - 1]!;
    return 1 - Math.min(...seen.map(({ now }) => Math.abs(now - ARRIVES[index]!))) / way;
  });

describe("the film under the hand", () => {
  it.each([
    [60, 60],
    [120, 60],
    [250, 60],
    [60, 15],
  ])("shows every place to a wheel turned every %i ms, at %i frames a second", (every, fps) => {
    for (const way of [1, -1]) {
      const { hand, seen, run } = watch();
      if (way < 0) {
        hand.at = JOURNEY_SPAN + 5;
        run(4);
        seen.length = 0;
      }
      while (way > 0 ? hand.at < JOURNEY_SPAN + 6 : hand.at > 0) {
        hand.at += way;
        run(every / 1000, fps);
        // The stage only leaves the window with the film at its end.
        if (hand.at > JOURNEY_SPAN) expect(seen.at(-1)!.now).toBe(ARRIVES.at(-1));
      }
      run(1, fps);
      for (const share of settled(seen)) expect(share).toBeGreaterThan(0.8);
      const films = seen.map(({ now }) => now * way);
      expect(films).toEqual([...films].sort((a, b) => a - b));
      expect(Math.max(...seen.map(({ veil }) => veil))).toBe(0);
    }
  });

  it("follows a touchpad's small steps through every place", () => {
    const { hand, seen, run } = watch();
    for (let push = 0; hand.at < JOURNEY_SPAN + 3; push += 1)
      for (let speed = 0.42; speed > 0.01; speed *= 0.93) {
        hand.at += speed;
        run(1 / 60);
      }
    for (const share of settled(seen)) expect(share).toBeGreaterThan(0.8);
  });

  it("is never left unfinished above the products, however hard the page was thrown", () => {
    const { hand, seen, run } = watch();
    for (let frame = 0; frame < 12; frame += 1) {
      hand.at += 4.5;
      run(1 / 60);
      if (hand.at > JOURNEY_SPAN) expect(seen.at(-1)!.now).toBe(ARRIVES.at(-1));
    }
    hand.at = 0;
    run(2);
    expect(seen.at(-1)!.now).toBe(0);
    expect(Math.max(...seen.map(({ veil }) => veil))).toBe(0);
  });

  it("goes to a picked place through the dark, both ways, and takes up what is asked meanwhile", () => {
    const { hand, seen, player, run } = watch();
    hand.at = STOPS[1]!;
    run(3);
    for (const place of [5, 8, 1, 2]) {
      const from = seen.at(-1)!.now;
      seen.length = 0;
      hand.at = STOPS[place]!;
      player.dissolve();
      run(1.3);
      // Only the two places are ever shown, and the change between them lies in full dark.
      expect(new Set(seen.map(({ now }) => now))).toEqual(new Set([from, ARRIVES[place]]));
      expect(seen.find(({ cut }) => cut)!.veil).toBe(1);
      expect(seen.at(-1)!.veil).toBe(0);
    }
    // Another name is picked while the picture is still going down.
    hand.at = STOPS[7]!;
    player.dissolve();
    run(0.05);
    hand.at = STOPS[3]!;
    player.dissolve();
    run(1.3);
    expect(seen.at(-1)!.now).toBe(ARRIVES[3]);
  });

  it("keeps the opening screen up for a page moved on before the film was here, and never goes dark", () => {
    let here = false;
    const { seen, run } = watch({ loaded: () => here, at: 1 });
    run(1);
    expect(seen.every(({ now, veil }) => now === 0 && veil === 0)).toBe(true);
    here = true;
    run(1);
    expect(seen.every(({ veil }) => veil === 0)).toBe(true);
  });

  it("stands, and keeps the page, at the last picture that is here", () => {
    let here = false;
    const { hand, seen, run } = watch({ loaded: (place) => here || place < 6 });
    for (let notch = 0; notch < 60; notch += 1) {
      hand.at += 1;
      run(0.06);
    }
    expect(seen.at(-1)!.now).toBe(ARRIVES[5]);
    expect(hand.at).toBeLessThanOrEqual(STOPS[6]!);
    expect(Math.max(...seen.map(({ veil }) => veil))).toBe(0);
    here = true;
    hand.at = STOPS[6]!;
    run(2);
    expect(seen.at(-1)!.now).toBe(ARRIVES[6]);
  });

  it("tells how far it can go without waiting for pictures it is nowhere near", () => {
    const waited = new Set<number>();
    const { hand, player, run } = watch({
      loaded: (place, wanted) => {
        if (place >= 6 && wanted) waited.add(place);
        return place < 6;
      },
    });
    expect(player.reach(1)).toBe(ENDS[5]);
    expect(waited).toEqual(new Set());
    hand.at = ENDS[5]! - 1;
    run(1);
    expect(player.reach(1)).toBe(ENDS[5]);
    expect(waited).toEqual(new Set([6]));
  });
});

describe("quoteTarget", () => {
  it("sends a visitor, and anyone not known yet, to the account request - never to the login page", () => {
    expect(quoteTarget(false)).toBe(APP_ROUTES.openAccount);
    expect(quoteTarget(undefined)).toBe(APP_ROUTES.openAccount);
  });

  it("takes the product along to the account request, and leaves the design projects as they are", () => {
    expect(quoteTarget(false, "cup-pet")).toBe(`${APP_ROUTES.openAccount}?san-pham=cup-pet`);
    expect(quoteTarget(true, "cup-pet")).toBe(STORE_ROUTES.design.projects);
  });

  it("sends a signed-in customer to their design projects", () => {
    expect(quoteTarget(true)).toBe(STORE_ROUTES.design.projects);
  });
});
