import { describe, expect, it } from "vitest";

import { APP_ROUTES, STORE_ROUTES } from "@/constants";

import { createFpsWatch } from "../fps-watch";
import { BEATS, createJourney, JOURNEY_START, labelTime, STILL_TIMES } from "../journey";
import { quoteTarget } from "../quote-target";
import { resolveStageMode, supportsWebgl } from "../stage-mode";

const fine = { reducedMotion: false, webgl: true, sceneFailed: false, tooSlow: false };

describe("resolveStageMode", () => {
  it("shows the live scene when nothing stands in the way", () => {
    expect(resolveStageMode(fine)).toBe("scene");
  });

  it("stacks the five blocks for reduced motion, whatever else is true", () => {
    expect(resolveStageMode({ ...fine, reducedMotion: true })).toBe("stacked");
    expect(
      resolveStageMode({ reducedMotion: true, webgl: false, sceneFailed: true, tooSlow: true }),
    ).toBe("stacked");
  });

  it.each([{ webgl: false }, { sceneFailed: true }, { tooSlow: true }])(
    "falls back to the stills when %o",
    (change) => {
      expect(resolveStageMode({ ...fine, ...change })).toBe("stills");
    },
  );
});

describe("supportsWebgl", () => {
  it("is false without a document, without a context, and when the browser throws", () => {
    expect(supportsWebgl(undefined)).toBe(false);
    expect(supportsWebgl({ createElement: () => ({ getContext: () => null }) } as never)).toBe(
      false,
    );
    expect(
      supportsWebgl({
        createElement: () => {
          throw new Error("blocked");
        },
      } as never),
    ).toBe(false);
  });

  it("is true when a context is handed out", () => {
    expect(supportsWebgl({ createElement: () => ({ getContext: () => ({}) }) } as never)).toBe(
      true,
    );
  });
});

describe("createFpsWatch", () => {
  const run = (
    watch: ReturnType<typeof createFpsWatch>,
    from: number,
    ms: number,
    step: number,
  ) => {
    let tripped = false;
    let now = from;
    for (; now <= from + ms; now += step) tripped = watch.frame(now) || tripped;
    return { tripped, now };
  };

  it("never trips at 60 frames a second", () => {
    expect(run(createFpsWatch(), 0, 10_000, 1000 / 60).tripped).toBe(false);
  });

  it("trips after two slow seconds in a row, once", () => {
    const watch = createFpsWatch();
    const first = run(watch, 0, 2_200, 1000 / 30);
    expect(first.tripped).toBe(true);
    expect(run(watch, first.now, 3_000, 1000 / 30).tripped).toBe(false);
  });

  it("forgives one slow second between fast ones", () => {
    const watch = createFpsWatch();
    let at = run(watch, 0, 1_050, 1000 / 30).now;
    at = run(watch, at, 1_050, 1000 / 60).now;
    expect(run(watch, at, 1_050, 1000 / 30).tripped).toBe(false);
  });

  it("does not judge a stretch the tab spent in the background", () => {
    const watch = createFpsWatch();
    let tripped = false;
    for (let now = 0; now < 20_000; now += 900) tripped = watch.frame(now) || tripped;
    expect(tripped).toBe(false);
  });
});

describe("journey", () => {
  it("has five beats, each with a label inside its own stretch of the timeline", () => {
    expect(BEATS).toHaveLength(5);
    BEATS.forEach((beat, index) => {
      expect(labelTime(beat)).toBeGreaterThan(index);
      expect(labelTime(beat)).toBeLessThan(index + 1);
    });
    expect(STILL_TIMES).toHaveLength(6);
  });

  it("starts as the opening screen: the print fully on the cup, nothing else on stage", () => {
    const journey = createJourney();
    expect(journey).toEqual(JOURNEY_START);
    expect(journey).not.toBe(JOURNEY_START);
    expect(journey.wrap).toBe(1);
    expect(journey.stack + journey.pallet + journey.truck + journey.docs).toBe(0);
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
