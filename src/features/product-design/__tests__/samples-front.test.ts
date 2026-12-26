import { describe, expect, it } from "vitest";

import { cellsOf } from "../samples/cells";
import { frontOf, straightened } from "../samples/front";
import { sampleOf } from "../samples/samples";
import { settingOf, type ProductName } from "./samples-harness";

const straight = (product: ProductName) => straightened(settingOf(product).setting);

describe("the front of a product", () => {
  it.each([
    ["a box, all six faces", "TOP"],
    ["a brown bag, all faces", "FRONT"],
    ["a brown bag, one face", "FRONT"],
  ] as const)("of %s is all that prints on the face it is looked at from first", (name, code) => {
    const product = straight(name);
    const front = frontOf(product)!;
    const area = product.template.printAreas.find((one) => one.code === code)!;
    expect(front.code).toBe(code);
    expect(front.view.width).toBeCloseTo(area.widthMm);
    expect(front.view.height).toBeCloseTo(area.heightMm);
  });

  it("of a cup printed all round is a third of its wall, in the middle", () => {
    const product = straight("a paper cup, all round");
    const { view } = frontOf(product)!;
    const wall = product.surfaces.byCode.BODY!.flatBounds;
    expect(view.width).toBeLessThan(wall.width / 3);
    expect(view.width).toBeGreaterThan(wall.width / 4);
    expect(view.x + view.width / 2).toBeCloseTo(wall.width / 2);
  });

  it("of a cup printed in one frame is that frame", () => {
    const { view } = frontOf(straight("a paper cup, one frame"))!;
    expect(view.width).toBeCloseTo(60);
  });

  it("has a drawing in its middle where a sample stands more of them round a low bowl", () => {
    const product = straight("a brown bowl, all round");
    const { around } = sampleOf("ring-flowers").look;
    const middle = (from: typeof around) => {
      const { view } = frontOf(product, from)!;
      const { u } = product.surfaces.byCode.BODY!.fromFlat(view.x + view.width / 2, view.y);
      return cellsOf(product, around).some((cell) => Math.abs(cell.u - u) < 0.01);
    };
    expect(cellsOf(product, around).length).toBeGreaterThan(3);
    expect(middle(around)).toBe(true);
  });
});
