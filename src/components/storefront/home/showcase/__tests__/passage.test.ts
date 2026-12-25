import { describe, expect, it } from "vitest";

import { evened, lensAt, nearestOf, seen, seenFrom } from "../passage";

const VIEW = { width: 1853, height: 920 };
const FROM = { x: 860, y: 340 };
const along = Array.from({ length: 101 }, (_, step) => step / 100);

describe("the way out of the products", () => {
  it("has let go of the words before a quarter of the way", () => {
    expect(seen(0)).toBe(1);
    expect(seen(0.24)).toBe(0);
    expect(seen(1)).toBe(0);
  });

  it.each(["deep", "step"] as const)("begins without ink and ends in nothing else: %s", (way) => {
    expect(evened(0, way)).toBe(0);
    expect(evened(1, way)).toBe(1);
    const shares = along.map((p) => evened(p, way));
    expect(shares).toEqual([...shares].sort((a, b) => a - b));
  });

  it("starts at the product as it stands and ends in the window's middle", () => {
    expect(lensAt(0, FROM, 12, VIEW)).toEqual({ ...FROM, scale: 1 });
    const end = lensAt(1, FROM, 12, VIEW);
    expect(end.x).toBeCloseTo(VIEW.width / 2);
    expect(end.y).toBeCloseTo(VIEW.height / 2);
    expect(end.scale).toBeCloseTo(12);
  });

  it("comes nearer without a halt or a step back", () => {
    const scales = along.map((p) => lensAt(p, FROM, 12, VIEW).scale);
    expect(scales).toEqual([...scales].sort((a, b) => a - b));
  });

  it("goes in until the flat ink fills the window, but not for ever", () => {
    expect(nearestOf("deep", 200, VIEW) * 200).toBeGreaterThan(VIEW.width);
    expect(nearestOf("deep", 8, VIEW)).toBeLessThan(20);
  });

  it("takes only a step where the pictures for the way in are not made: what is there stays sharp", () => {
    const nearest = nearestOf("step", 200, VIEW);
    for (const p of along)
      if (evened(p, "step") < 1) expect(lensAt(p, FROM, nearest, VIEW).scale).toBeLessThan(1.5);
  });

  it("knows all that the window shows from a nearness on", () => {
    const seenThen = seenFrom(3, FROM, 12, VIEW);
    for (const p of along) {
      const lens = lensAt(p, FROM, 12, VIEW);
      if (lens.scale < 3) continue;
      const left = FROM.x - lens.x / lens.scale;
      const top = FROM.y - lens.y / lens.scale;
      expect(left).toBeGreaterThanOrEqual(seenThen.left - 0.5);
      expect(top).toBeGreaterThanOrEqual(seenThen.top - 0.5);
      expect(left + VIEW.width / lens.scale).toBeLessThanOrEqual(
        seenThen.left + seenThen.width + 0.5,
      );
      expect(top + VIEW.height / lens.scale).toBeLessThanOrEqual(
        seenThen.top + seenThen.height + 0.5,
      );
    }
  });
});
