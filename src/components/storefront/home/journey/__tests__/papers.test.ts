import { describe, expect, it } from "vitest";

import { PRINT_ZONES } from "../../data/landing-assets";
import measured from "../papers.measured.json";
import { lensFor, type Shot, SHOTS } from "../papers";

/** The stage in the windows the page is looked at in, and the page's rem there. */
type Stage = readonly [width: number, height: number, rem: number];
const STAGES: readonly Stage[] = [
  [1280, 656, 16],
  [1440, 836, 16],
  [1853, 856, 16],
  [1920, 1014, 16.6],
  [2560, 1212, 22.1],
  [3440, 1210, 22.6],
];
/** How far the desk's wood goes on past its photograph, and how far it has faded there (scripts/widen-desk.py). */
const WOOD = { left: -0.32, top: -0.32, right: 1.04, bottom: 1.04 };
const WHOLE = { left: -0.2, top: -0.14 };

/** The picture as the stylesheet leans and moves it (journey.module.css: `.tilt`, `[data-lens]`). */
function lens(shot: Shot, [width, height, rem]: Stage) {
  const wide = Math.max(width, (height * 16) / 9);
  const tall = (wide * 9) / 16;
  const close = shot.s * (1 + shot.fit * (lensFor(width, height, 1).near - 1));
  const away = 94 * rem;
  const lean = (shot.tilt * Math.PI) / 180;
  const middle = { x: wide / 2, y: tall * 0.58 };
  const margin = { x: (wide - width) / 2, y: (tall - height) / 2 };
  return {
    /** Where on the stage a point of the photograph stands. */
    shows(x: number, y: number) {
      const right = (0.5 + shot.cx / 100 + close * (x - shot.fx)) * wide - middle.x;
      const down = (0.5 + shot.cy / 100 + close * (y - shot.fy)) * tall - middle.y;
      const near = away / (away - down * Math.sin(lean));
      return {
        x: right * near + middle.x - margin.x,
        y: down * Math.cos(lean) * near + middle.y - margin.y,
      };
    },
    /** Which point of the photograph a point of the stage shows. */
    sees(x: number, y: number) {
      const under = y + margin.y - middle.y;
      const down = (under * away) / (away * Math.cos(lean) + under * Math.sin(lean));
      const near = away / (away - down * Math.sin(lean));
      const right = (x + margin.x - middle.x) / near;
      return {
        x: ((right + middle.x) / wide - 0.5 - shot.cx / 100) / close + shot.fx,
        y: ((down + middle.y) / tall - 0.5 - shot.cy / 100) / close + shot.fy,
      };
    },
  };
}
/** Where on the photograph a line of the page stands, given in points. */
const line = (points: number) =>
  PRINT_ZONES.sheet.top + (points / measured.page[1]!) * PRINT_ZONES.sheet.height;

describe.each(STAGES)("the papers on a stage of %i by %i", (...stage) => {
  const [width, height] = stage;
  const corners = [
    [0, 0],
    [width, 0],
    [0, height],
    [width, height],
  ] as const;

  it("lie on wood that goes past the window on every side, wherever the lens stands", () => {
    for (const [name, shot] of Object.entries(SHOTS)) {
      const { sees } = lens(shot, stage);
      // On the way there the far edge is still in the dark under the desk before it.
      const least = name === "arrive" ? WOOD : { ...WOOD, ...WHOLE };
      for (const [x, y] of corners) {
        const at = sees(x, y);
        expect(at.x).toBeGreaterThan(least.left);
        expect(at.x).toBeLessThan(least.right);
        expect(at.y).toBeGreaterThan(least.top);
        expect(at.y).toBeLessThan(least.bottom);
      }
    }
  });

  it("wait out of sight, wood and all, until the camera turns down to them", () => {
    const { shows } = lens(SHOTS.arrive, stage);
    const { below } = lensFor(width, height, 1);
    for (const x of [WOOD.left, 0, 0.5, WOOD.right])
      expect(below + shows(x, WOOD.top).y).toBeGreaterThanOrEqual(height);
  });

  it("rest on the quote from its upper edge to the last of its goods; the sums stay under the rail", () => {
    const { shows } = lens(SHOTS.goods, stage);
    const [, last] = measured.quote.goods as [number, number];
    expect(shows(0.5, line(0)).y).toBeGreaterThan(0);
    // The next line's letters begin a little under the rule.
    expect(shows(0.5, line(last + 5)).y).toBeGreaterThan(height - 3.6 * stage[2]);
  });
});
