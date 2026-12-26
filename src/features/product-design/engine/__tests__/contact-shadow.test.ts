import { BoxGeometry, CylinderGeometry, Group, Mesh } from "three";
import { describe, expect, it } from "vitest";

import { footOf, shadowAt } from "../viewer3d/contact-shadow";

/** A product standing on the ground at the origin. */
function standing(geometry: BoxGeometry | CylinderGeometry, height: number, x = 0) {
  const mesh = new Mesh(geometry);
  mesh.position.set(x, height / 2, 0);
  return new Group().add(mesh);
}

describe("the shadow under a product", () => {
  it("has the shape of what stands on the ground: the sides of a box, the base of a cup and not its rim", () => {
    const box = footOf(standing(new BoxGeometry(200, 80, 150), 80, 10));
    expect(box.foot).toEqual({ x: 10, z: 0, halfX: 100, halfZ: 75, round: false });

    const { foot } = footOf(standing(new CylinderGeometry(45, 30, 110, 64), 110));
    expect(foot.round).toBe(true);
    expect(foot.halfX).toBeCloseTo(30, 1);
    expect(foot.halfZ).toBeCloseTo(30, 1);
  });

  it("is short under a low product, and under a tall one no longer than the product is wide", () => {
    expect(footOf(standing(new BoxGeometry(200, 40, 150), 40)).reach).toBe(20);
    expect(footOf(standing(new BoxGeometry(200, 900, 150), 900)).reach).toBe(80);
  });

  it("is darkest where the product stands and gone where it no longer reaches", () => {
    const foot = { x: 0, z: 0, halfX: 100, halfZ: 75, round: false };
    const dark = shadowAt(foot, 40, 0, 0);
    expect(shadowAt(foot, 40, 100, 0)).toBe(dark);
    expect(shadowAt(foot, 40, 0, 75)).toBe(dark);
    expect(shadowAt(foot, 40, 110, 0)).toBeLessThan(dark);
    expect(shadowAt(foot, 40, 110, 0)).toBeGreaterThan(shadowAt(foot, 40, 130, 0));
    expect(shadowAt(foot, 40, 141, 0)).toBe(0);
    // The corner of a box casts one too, that of a round foot is open ground.
    expect(shadowAt(foot, 40, 100, 75)).toBe(dark);
    expect(shadowAt({ ...foot, halfX: 75, round: true }, 20, 75, 75)).toBe(0);
  });
});
