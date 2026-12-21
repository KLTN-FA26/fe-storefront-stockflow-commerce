import { describe, expect, it } from "vitest";

import { APP_ROUTES, STORE_ROUTES } from "@/constants";

import { LANDING_ASSETS } from "../../data/landing-assets";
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
      expect(LANDING_ASSETS[stage.plate].src).toMatch(/^\/landing\/plates\//);
      for (const callout of stage.callouts)
        for (const share of [...callout.at, ...callout.note]) {
          expect(share).toBeGreaterThan(0);
          expect(share).toBeLessThan(1);
        }
    }
  });

  it("places the cup on the opening screen and on every stage", () => {
    expect(CUP_MARKS).toHaveLength(STAGES.length + 1);
    expect(CUP_MARKS[0].opacity).toBe(1);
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
