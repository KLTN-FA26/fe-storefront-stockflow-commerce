import { describe, expect, it } from "vitest";

import { APP_ROUTES, STORE_ROUTES } from "@/constants";

import { LANDING_ASSETS } from "../../data/landing-assets";
import {
  AISLE_REST,
  CUP_MARKS,
  JOURNEY_SPAN,
  PASSES,
  RESTS,
  restFor,
  STAGES,
  STARTS,
} from "../../journey/stages";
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
      expect(LANDING_ASSETS[stage.plate].src).toMatch(/^\/landing\/plates\//);
    }
  });

  it("places the cup on the opening screen and at the design stage only", () => {
    expect(CUP_MARKS).toHaveLength(2);
  });

  it("gives every screen its start, in order, and ends after the last stage", () => {
    expect(STARTS).toHaveLength(STAGES.length + 2);
    expect([...STARTS]).toEqual([...STARTS].sort((a, b) => a - b));
    expect(JOURNEY_SPAN).toBeGreaterThan(STARTS[STARTS.length - 1]!);
  });

  it("lets every stage rest, composed, before the next one starts to come in", () => {
    expect([...RESTS]).toEqual([...RESTS].sort((a, b) => a - b));
    STAGES.forEach((_, index) => {
      const next = STARTS[index + 2]!;
      // The stop between the racks is on the way to a stage, not one of its own moments.
      const rests = RESTS.filter(
        (rest) => rest >= STARTS[index + 1]! && rest < next && rest !== AISLE_REST,
      );
      expect(rests.length).toBeGreaterThan(0);
      if (index < STAGES.length - 1)
        expect(rests.at(-1)!).toBeLessThanOrEqual(next - PASSES[index + 2]!);
    });
  });

  it("eases a stopped scroll on to a composed moment, and never far back against the hand", () => {
    const [, design, papers] = STARTS;
    const settled = RESTS.find((rest) => rest > papers!)!;
    // Just short of a moment, going down: on to it. Just past it: back on it.
    expect(restFor(design! + 0.2, 1)).toBe(RESTS[1]);
    expect(restFor(RESTS[1]! + 0.1, 1)).toBe(RESTS[1]);
    // A little way down the opening screen is nobody's moment: the scroll stays where it was left.
    expect(restFor(0.3, 1)).toBe(0.3);
    // A stage half way in is brought in; one that has barely started is let go again.
    expect(restFor(papers! - PASSES[2] * 0.4, 1)).toBe(settled);
    expect(restFor(papers! - PASSES[2] * 0.9, 1)).toBe(RESTS[2]);
    // Going back up, the pass is undone from the same distance.
    expect(restFor(papers! - PASSES[2] * 0.5, -1)).toBe(RESTS[2]);
    for (let at = 0; at <= JOURNEY_SPAN; at += 0.05) {
      for (const going of [1, -1]) expect(Math.abs(restFor(at, going) - at)).toBeLessThan(1.5);
    }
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
