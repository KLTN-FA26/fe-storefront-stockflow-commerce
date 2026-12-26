import { describe, expect, it } from "vitest";

import { fitNet, NAME_PX } from "../components/studio/fit-net";
import { createSurfaces } from "../engine";
import { bagM, boxM } from "../engine/__tests__/fixtures";

const facesOf = (template: typeof boxM) => {
  const { order, byCode } = createSurfaces(template);
  return order.map((code) => ({ code, ...byCode[code]!.flatBounds }));
};

/** Every face's box on screen, the line with its name over it included. */
function boxes(template: typeof boxM, room: { width: number; height: number }) {
  const faces = facesOf(template);
  const fit = fitNet(template.model.kind, faces, room)!;
  return fit.places.map(({ code, x, y, quarters }) => {
    const face = faces.find((one) => one.code === code)!;
    const [w, h] = quarters % 2 === 0 ? [face.width, face.height] : [face.height, face.width];
    const [wide, tall] = [w * fit.scale, h * fit.scale];
    return {
      code,
      left: x - wide / 2,
      right: x + wide / 2,
      top: y - tall / 2 - NAME_PX,
      bottom: y + tall / 2,
    };
  });
}

describe("fitNet", () => {
  it.each([
    ["a box in a wide room", boxM, { width: 900, height: 600 }],
    ["a box in a narrow room", boxM, { width: 380, height: 700 }],
    ["a bag", bagM, { width: 560, height: 600 }],
  ])("keeps every face and its name in the room, none over another: %s", (_, template, room) => {
    const all = boxes(template, room);
    expect(all).toHaveLength(template.printAreas.length);
    for (const box of all) {
      expect(box.left).toBeGreaterThanOrEqual(0);
      expect(box.top).toBeGreaterThanOrEqual(0);
      expect(box.right).toBeLessThanOrEqual(room.width);
      expect(box.bottom).toBeLessThanOrEqual(room.height);
    }
    const over = all.flatMap((a, i) =>
      all
        .slice(i + 1)
        .filter(
          (b) =>
            a.left < b.right - 0.01 &&
            b.left < a.right - 0.01 &&
            a.top < b.bottom - 0.01 &&
            b.top < a.bottom - 0.01,
        )
        .map((b) => [a.code, b.code]),
    );
    expect(over).toEqual([]);
  });

  it("is nothing while there is no room yet", () => {
    expect(fitNet("parametric-box", facesOf(boxM), { width: 0, height: 0 })).toBeNull();
  });
});
