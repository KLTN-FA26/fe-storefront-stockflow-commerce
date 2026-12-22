import { describe, expect, it } from "vitest";

import { APP_ROUTES, STORE_ROUTES } from "@/constants";

import { LANDING_ASSETS } from "../../data/landing-assets";
import {
  ARRIVES,
  eased,
  FILM_LENGTH,
  JOURNEY_SPAN,
  leanAt,
  PLACES,
  placeAt,
  placeFor,
  stepAt,
  ZONES,
} from "../../journey/reel";
import { createPlayer, type Moment } from "../../journey/player";
import { CUP_MARKS, STAGES } from "../../journey/stages";
import { quoteTarget } from "../quote-target";

describe("the journey's stages", () => {
  it("tells five stages, each with a headline in lines, a figure and a photograph behind it", () => {
    expect(STAGES.map((stage) => stage.id)).toEqual([
      "design",
      "papers",
      "sample",
      "cartons",
      "truck",
    ]);
    for (const stage of STAGES) {
      expect(stage.lines.length).toBeGreaterThan(1);
      expect(stage.figure.value).toBeGreaterThan(0);
      expect(LANDING_ASSETS[stage.plate].src).toMatch(/^\/landing\/(plates|real)\//);
    }
  });

  it("places the cup on the opening screen and at the design stage only", () => {
    expect(CUP_MARKS).toHaveLength(2);
  });
});

describe("the journey's film", () => {
  it("goes through the plant and the warehouse in the order the goods do", () => {
    expect(PLACES.map((place) => place.id)).toEqual([
      ...["counter", "design", "flat", "quote", "signed", "plan", "proof"],
      ...["window", "press", "blanks", "former", "packing"],
      ...["cartons", "aisle", "racks", "staging", "loading", "sky", "dock", "away"],
    ]);
    const steps = PLACES.map((place) => place.step);
    expect(steps).toEqual([...steps].sort((a, b) => a - b));
  });

  it("has words at every place: a stage's own, or a line of what is seen there", () => {
    const told = ["counter", "design", "flat", "quote", "signed", "plan", "proof", "cartons"];
    for (const place of PLACES)
      if (!["dock", "away", ...told].includes(place.id)) expect(place.note?.title).toBeTruthy();
  });

  it("gives every place time to be reached and room on the scroll", () => {
    expect(ARRIVES).toHaveLength(PLACES.length);
    for (let index = 1; index < PLACES.length; index += 1) {
      expect(ARRIVES[index]!).toBeGreaterThan(ARRIVES[index - 1]!);
      expect(ZONES[index]!).toBeGreaterThan(ZONES[index - 1]!);
    }
    expect(JOURNEY_SPAN).toBeGreaterThan(ZONES.at(-1)!);
    expect([eased(0), eased(1)]).toEqual([0, 1]);
  });

  it("names a stage once its picture is taking over, never while the last one's still stands", () => {
    for (const id of ["design", "quote", "proof", "cartons", "loading"]) {
      const { index, from, there } = placeAt(id);
      expect(stepAt(from)).toBe(PLACES[index - 1]!.step);
      expect(stepAt(there)).toBe(PLACES[index]!.step);
    }
  });

  it("asks for one place a zone and holds on to it against a trembling hand", () => {
    expect(placeFor(0, 0)).toBe(0);
    expect(placeFor(ZONES[4]! + 0.01, 3)).toBe(4);
    expect(placeFor(ZONES[4]! - 0.02, 4)).toBe(4);
    expect(placeFor(ZONES[4]! - 0.2, 4)).toBe(3);
    expect(placeFor(JOURNEY_SPAN, 0)).toBe(PLACES.length - 1);
    expect(leanAt(ZONES[4]!, 4)).toBe(0);
    expect(leanAt(ZONES[5]!, 4)).toBe(1);
  });

  it("always comes to rest at a place, wherever the scroll stops and whichever way it came", () => {
    let scroll = 0;
    let moment: Moment | null = null;
    const player = createPlayer({
      scrolled: () => scroll,
      seen: () => true,
      loaded: () => true,
      show: (next) => {
        moment = next;
      },
    });
    player.tick(0.016);
    const stops = Array.from({ length: 60 }, (_, index) => (index * 0.137) % JOURNEY_SPAN);
    for (const stop of [...stops, ...stops.reverse(), JOURNEY_SPAN, 0]) {
      scroll = stop;
      for (let frame = 0; frame < 60 * 12; frame += 1) player.tick(0.016);
      expect(ARRIVES).toContain(moment!.now);
      expect(moment!.now).toBeLessThanOrEqual(FILM_LENGTH);
    }
  });

  it("does not set off for a picture that is not here yet", () => {
    let here = false;
    let scroll = 0;
    let now = 0;
    const player = createPlayer({
      scrolled: () => scroll,
      seen: () => true,
      loaded: (place) => here || place < 6,
      show: (next) => {
        now = next.now;
      },
    });
    player.tick(0.016);
    for (let place = 1; place <= 6; place += 1) {
      scroll = ZONES[place]! + 0.05;
      for (let frame = 0; frame < 300; frame += 1) player.tick(0.016);
    }
    expect(now).toBe(ARRIVES[5]);
    here = true;
    for (let frame = 0; frame < 300; frame += 1) player.tick(0.016);
    expect(now).toBe(ARRIVES[6]);
  });
});

describe("quoteTarget", () => {
  it("sends a visitor, and anyone not known yet, to the account request - never to the login page", () => {
    expect(quoteTarget(false)).toBe(APP_ROUTES.openAccount);
    expect(quoteTarget(undefined)).toBe(APP_ROUTES.openAccount);
  });

  it("sends a signed-in customer to their design projects", () => {
    expect(quoteTarget(true)).toBe(STORE_ROUTES.design.projects);
  });
});
