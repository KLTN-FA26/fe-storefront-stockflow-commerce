import { beforeEach, describe, expect, it, vi } from "vitest";

import { PRODUCT_LOOKS } from "../../data/product-looks";
import { bare, fetchPhoto } from "../painter";
import { type Item, printing } from "../printing";

import type { ProductCode } from "@/content/pages/products";

const surfaces = vi.hoisted(() => [] as { lost: boolean }[]);

vi.mock("../../../content/product-gl/surface", () => ({
  surface: async () => {
    const held = surfaces.at(-1);
    if (held && !held.lost) return held;
    surfaces.push({ lost: false });
    return surfaces.at(-1);
  },
}));
vi.mock("../painter", async (original) => ({
  ...(await original<typeof import("../painter")>()),
  dress: (each: Item) => Object.assign(each, { art: {} }),
  fetchPhoto: vi.fn(async () => ({})),
  paint: vi.fn(),
  sendPrint: (by: unknown, each: Item, photo?: unknown) =>
    photo ? Object.assign(each, { made: { by } }) : undefined,
}));

const itemOf = (code: ProductCode, out: number): Item => ({
  ...bare(code, PRODUCT_LOOKS[code]!),
  small: document.createElement("canvas"),
  large: document.createElement("canvas"),
  whole: false,
  out,
  run: null,
});

describe("printing", () => {
  beforeEach(() => {
    surfaces.length = 0;
    vi.mocked(fetchPhoto).mockClear();
  });

  it("prints all of them anew, once, when the surface they were drawn with has gone", async () => {
    const items = [itemOf("CUP_PAPER_WHITE", 1), itemOf("CUP_KRAFT", 0)];
    const dressed = vi.fn();
    const prints = printing(items, {
      chosen: () => 0,
      widths: () => ({ home: 100, front: 300 }),
      turned: () => {},
      dressed,
    });
    prints.wear({ ink: "#143a2d", name: "Mộc Cafe", layouts: ["FULL_WRAP", "FULL_WRAP"] });
    prints.begin();
    await vi.waitFor(() => expect(dressed).toHaveBeenCalledTimes(1));
    expect(items[0]!.whole).toBe(true);

    surfaces[0]!.lost = true;
    prints.drawLarge(0);
    prints.drawLarge(0);
    expect(items[0]!.whole).toBe(false);
    await vi.waitFor(() => expect(dressed).toHaveBeenCalledTimes(2));
    expect(items[0]!.whole).toBe(true);
    expect(items.map((item) => item.made?.by)).toEqual([surfaces[1], surfaces[1]]);
    expect(fetchPhoto).toHaveBeenCalledTimes(4);
  });
});
