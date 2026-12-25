import { describe, expect, it } from "vitest";

import { DOCK_KEEP } from "../../shelf-layout";
import { DOCK, layoutFor } from "../layout";
import { type Eye, overYard } from "../projection";
import { placeAt } from "../reel";

/** The stage of each window that counts, and the page's rem in it. */
const STAGES: readonly (readonly [width: number, height: number, rem: number])[] = [
  [1280, 656, 16],
  [1366, 704, 16],
  [1440, 836, 16],
  [1536, 800, 16],
  [1853, 856, 16],
  [1920, 1014, 16.6],
  [2560, 1212, 22.1],
  [3440, 1210, 22.6],
];

/** What the photograph takes in, the lens it was taken with standing 1.45 m over the yard (film.ts: `dockUv`). */
const [ACROSS, DOWN, HIGH] = [1.0871, 0.6115, 1.45];
const [COS, SIN] = [0.99983, -0.01834];

/** Where on the yard's picture lies what a point of the window shows of the ground; null when it shows none. */
function underLens(at: { x: number; y: number }, eye: Eye, view: { x: number; y: number }) {
  const across = (at.x - 0.5) * view.x * ACROSS;
  const down = ((at.y - 0.5) * view.y - (1 - view.y) * (0.5 - DOCK_KEEP)) * DOWN;
  const [cos, sin] = [Math.cos(eye.pitch), Math.sin(eye.pitch)];
  const ray = { x: across, y: -sin - down * cos, z: -cos + down * sin };
  if (ray.y > -1e-3) return null;
  const far = -eye.y / ray.y;
  const [x, z] = [eye.x + ray.x * far, eye.z + ray.z * far];
  const deep = HIGH * SIN - z * COS;
  return { across: 0.5 + x / deep / ACROSS, down: 0.5 - (-HIGH * COS - z * SIN) / deep / DOWN };
}

describe("the way down to the ground", () => {
  it.each(STAGES)("looks at yard down to the window's foot, %i by %i", (width, height, rem) => {
    const { frame } = layoutFor(width, height, rem);
    const view = { x: width / frame.width, y: height / frame.height };
    const { from, way } = placeAt("shelf");
    const corners = [0, 1].flatMap((x) => [0.7, 0.85, 1].map((y) => ({ x, y })));
    for (let step = 0; step <= 40; step += 1) {
      const eye = overYard(from + (way * step) / 40);
      for (const corner of corners) {
        const place = underLens(corner, eye, view);
        if (!place) continue;
        // A few of its last dots may be drawn out at the left: that is less than anybody sees.
        expect(place.across).toBeGreaterThan(-0.003);
        expect(place.across).toBeLessThan(DOCK.across);
        expect(place.down).toBeLessThan(DOCK.down);
      }
    }
  });
});
