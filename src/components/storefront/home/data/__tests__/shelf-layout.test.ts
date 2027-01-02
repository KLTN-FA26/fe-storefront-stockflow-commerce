import { describe, expect, it } from "vitest";

import {
  between,
  bodyOf,
  homesOf,
  inFront,
  roomEnds,
  thingOf,
  type Thing,
  type View,
} from "../../shelf-layout";
import { WORDS } from "../../showcase/stage";
import { PRODUCT_LOOKS, SEEDED_PRODUCT_TYPES } from "../product-looks";

const things = SEEDED_PRODUCT_TYPES.map(({ code }) => thingOf(PRODUCT_LOOKS[code]!));

/** Windows as they are met, with the page's column in them (globals.css: `--page-w`, `--page-x`). */
const views = (
  [
    [1853, 856, 1760, 88],
    [1280, 656, 1280, 64],
    [1425, 836, 1380, 72],
    [3440, 1212, 2480, 124],
  ] as const
).map(([width, height, column, margin]): View => ({
  width,
  height,
  left: (width - column) / 2 + margin,
  column,
}));

const each = (check: (view: View, all: readonly Thing[]) => void) => {
  for (const view of views) for (const count of [7, 6, 4, 1]) check(view, things.slice(0, count));
};

describe("where the products stand", () => {
  it("gives everyone a place in which nothing stands before anything else", () => {
    each((view, all) => {
      const homes = homesOf(all, view);
      const bodies = all.map((thing, index) => bodyOf(thing, homes[index]!));
      bodies.forEach((body, index) => {
        const next = bodies[index + 1];
        if (next) expect(body.left + body.width).toBeLessThan(next.left);
        else expect(body.left + body.width).toBeLessThan(view.width);
        for (const thing of all) {
          const front = bodyOf(thing, inFront(thing, view));
          expect(front.left + front.width).toBeLessThan(body.left);
        }
      });
    });
  });

  it("keeps the words and their sheet clear of whatever stands in front", () => {
    each((view, all) => {
      const end = roomEnds(all, view);
      expect(end).toBeGreaterThanOrEqual(view.left + (WORDS - 0.01) * view.column);
      for (const thing of all)
        expect(bodyOf(thing, inFront(thing, view)).left).toBeGreaterThan(end);
    });
  });

  it("shows the one in front whole", () => {
    each((view, all) => {
      for (const thing of all) {
        const front = bodyOf(thing, inFront(thing, view));
        expect(front.top).toBeGreaterThan(0.05 * view.height);
        expect(front.top + front.height).toBeLessThan(0.95 * view.height);
      }
    });
  });

  it("lets one walk to the front in a straight line, ever nearer", () => {
    const view = views[0]!;
    const homes = homesOf(things, view);
    things.forEach((thing, index) => {
      const [home, front] = [homes[index]!, inFront(thing, view)];
      let before = home.scale;
      for (let out = 0.1; out <= 1.0001; out += 0.1) {
        const at = between(home, front, out);
        expect(at.scale).toBeGreaterThan(before);
        before = at.scale;
        const [along, down] = [
          (at.x - home.x) / (front.x - home.x),
          (at.y - home.y) / (front.y - home.y),
        ];
        expect(along).toBeCloseTo(down, 6);
      }
      const there = between(home, front, 1);
      for (const key of ["x", "y", "scale"] as const) expect(there[key]).toBeCloseTo(front[key], 6);
    });
  });
});
