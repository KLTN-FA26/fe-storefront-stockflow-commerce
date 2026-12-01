// @vitest-environment node
import { describe, expect, it } from "vitest";

import { areaFramed, createSurfaces, cupSector } from "../surfaces";
import { customizationTemplateSchema, type CupModel } from "../template/schema";
import { bagM, cup12oz } from "./fixtures";

describe("print surfaces", () => {
  it("derives the 12oz cup sector", () => {
    const s = cupSector(cup12oz.model as CupModel);
    expect(s.slantMm).toBeCloseTo(111.02, 2);
    expect(s.sweepRad * s.outerRadiusMm).toBeCloseTo(Math.PI * 90, 6); // rim circumference
    expect(s.sweepRad * s.innerRadiusMm).toBeCloseTo(Math.PI * 60, 6); // base circumference
    expect(s.trimOuterMm).toBeCloseTo(327.05, 2);
    expect(s.trimInnerMm).toBeCloseTo(230.04, 2);
  });

  it("keeps an element upright and round-trips surface coordinates", () => {
    const cup = createSurfaces(cup12oz).byCode.BODY!;
    const s = cupSector(cup12oz.model as CupModel);
    expect(cup.toFlat((s.sweepRad * s.midRadiusMm) / 2, 50).uprightRad).toBeCloseTo(0);
    expect(cup.toFlat(0, 50).uprightRad).toBeCloseTo(-s.sweepRad / 2);
    for (const u of [0, 40, 140, 260])
      for (const v of [6, 50, 100]) {
        const f = cup.toFlat(u, v);
        const back = cup.fromFlat(f.x, f.y);
        expect(back.u).toBeCloseTo(u, 9);
        expect(back.v).toBeCloseTo(v, 9);
      }
  });

  it("builds bag sides: the area under the top fold, the side's whole height around it", () => {
    const set = createSurfaces(bagM);
    expect(set.order).toEqual(["FRONT", "BACK", "LEFT", "RIGHT"]);
    const front = set.byCode.FRONT!;
    // 320 mm tall, the 40 mm top fold above the 260 × 280 area (BE `bagAreas`).
    expect(front.flatBounds).toEqual({ x: 0, y: 0, width: 260, height: 320 });
    expect(front.areaBounds).toEqual({ x: 0, y: 40, width: 260, height: 280 });
    expect(set.byCode.LEFT!.areaBounds).toEqual({ x: 0, y: 40, width: 120, height: 280 });
    expect(front.toFlat(0, 0)).toEqual({ x: 0, y: 40, uprightRad: 0 });
    expect(front.contains({ x: 1, y: 41 })).toBe(true);
    expect(front.contains({ x: 1, y: 20 })).toBe(false);
  });

  it("rejects a cup template whose print area does not match the geometry", () => {
    const bad = structuredClone(cup12oz);
    (bad.printAreas[0]!.shape as { sweepRad: number }).sweepRad = 0.9;
    expect(customizationTemplateSchema.safeParse(bad).success).toBe(false);
  });

  it("accepts the shared fixtures", () => {
    expect(customizationTemplateSchema.parse(cup12oz)).toEqual(cup12oz);
    expect(customizationTemplateSchema.parse(bagM)).toEqual(bagM);
  });

  it("reports the mismatching print area on its shape", () => {
    const badCup = structuredClone(cup12oz);
    (badCup.printAreas[0]!.shape as { innerRadiusMm: number }).innerRadiusMm = 230.2;
    expect(customizationTemplateSchema.safeParse(badCup).error?.issues).toEqual([
      expect.objectContaining({
        path: ["printAreas", 0, "shape"],
        message: "Print area BODY does not match the cup geometry",
      }),
    ]);

    const badBag = structuredClone(bagM);
    badBag.printAreas[2]!.shape = cup12oz.printAreas[0]!.shape;
    expect(customizationTemplateSchema.safeParse(badBag).error?.issues).toEqual([
      expect.objectContaining({ path: ["printAreas", 2, "shape"] }),
    ]);
  });

  it("outlines the cup's band between the corners of its surface range", () => {
    const cup = createSurfaces(cup12oz).byCode.BODY!;
    const s = cupSector(cup12oz.model as CupModel);
    const band = cup.outline();
    expect(band.map((cmd) => cmd.c)).toEqual(["M", "A", "L", "A", "Z"]);
    const topLeft = cup.toFlat(cup.uRange[0], cup.vRange[0]);
    const bottomRight = cup.toFlat(cup.uRange[1], cup.vRange[1]);
    expect(band[0]).toMatchObject({
      x: expect.closeTo(topLeft.x, 9),
      y: expect.closeTo(topLeft.y, 9),
    });
    expect(band[1]).toMatchObject({ r: expect.closeTo(s.trimOuterMm, 9), ccw: false });
    expect(band[2]).toMatchObject({
      x: expect.closeTo(bottomRight.x, 9),
      y: expect.closeTo(bottomRight.y, 9),
    });
    expect(band[3]).toMatchObject({ r: expect.closeTo(s.trimInnerMm, 9), ccw: true });
    // The product's line is the whole wall, rim to base.
    const wall = cup.productOutline();
    expect(wall[1]).toMatchObject({ r: expect.closeTo(s.outerRadiusMm, 9) });
    expect(wall[3]).toMatchObject({ r: expect.closeTo(s.innerRadiusMm, 9) });
  });

  it("draws exactly two lines: the product's outline and the print area (owner decision 2026-12-01)", () => {
    for (const surface of [
      createSurfaces(cup12oz).byCode.BODY!,
      ...Object.values(createSurfaces(bagM).byCode),
    ]) {
      expect(surface.guides().map((g) => g.kind)).toEqual(["product", "area"]);
    }
  });

  it("closes the cup's band exactly once round the cup: no glue flap", () => {
    const cup = createSurfaces(cup12oz).byCode.BODY!;
    const s = cupSector(cup12oz.model as CupModel);
    expect(cup.uRange[1]).toBeCloseTo(s.sweepRad * s.midRadiusMm, 9);
    // Just past the band's end is off the area, just before it on.
    const end = cup.toFlat(cup.uRange[1] - 0.5, 50);
    const past = cup.toFlat(cup.uRange[1] + 0.5, 50);
    expect(cup.contains(end)).toBe(true);
    expect(cup.contains(past)).toBe(false);
  });

  it("the 12oz cup's print area is BE's 269.39 × 117.43 mm, the whole wall around it", () => {
    const cup = createSurfaces(cup12oz).byCode.BODY!;
    expect(cup.kind).toBe("sector");
    // BE `CupGeometry.box` / the template's widthMm × heightMm.
    expect(cup.areaBounds.width).toBeCloseTo(269.39, 2);
    expect(cup.areaBounds.height).toBeCloseTo(117.43, 2);
    // The editor shows the whole wall: its box holds the band's.
    const { flatBounds: wall, areaBounds: band } = cup;
    expect(wall).toMatchObject({ x: 0, y: 0 });
    expect(band.x).toBeGreaterThanOrEqual(0);
    expect(band.y).toBeGreaterThan(0);
    expect(band.x + band.width).toBeLessThanOrEqual(wall.width + 1e-9);
    expect(band.y + band.height).toBeLessThan(wall.height);
  });

  it("frames a surface to its print area for the design file, u/v unchanged", () => {
    const cup = createSurfaces(cup12oz).byCode.BODY!;
    const page = areaFramed(cup);
    expect(page.flatBounds).toEqual({
      x: 0,
      y: 0,
      width: expect.closeTo(269.39, 2),
      height: expect.closeTo(117.43, 2),
    });
    for (const [u, v] of [
      [0, 6],
      [140, 50],
      [cup.uRange[1], cup.vRange[1]],
    ] as const) {
      const a = cup.toFlat(u, v);
      const b = page.toFlat(u, v);
      expect(b.x).toBeCloseTo(a.x - cup.areaBounds.x, 9);
      expect(b.y).toBeCloseTo(a.y - cup.areaBounds.y, 9);
      expect(page.fromFlat(b.x, b.y).u).toBeCloseTo(u, 9);
      expect(page.contains(b)).toBe(cup.contains(a));
    }
  });

  it("treats a cup with almost no taper as a cylinder π × top diameter wide", () => {
    const model: CupModel = {
      ...(cup12oz.model as CupModel),
      topDiameterMm: 80,
      bottomDiameterMm: 79.6,
    };
    const area = { ...cup12oz.printAreas[0]!, shape: { type: "rect" as const } };
    const template = customizationTemplateSchema.parse({ ...cup12oz, model, printAreas: [area] });
    const body = createSurfaces(template).byCode.BODY!;
    expect(body.kind).toBe("rect");
    expect(body.areaBounds.width).toBeCloseTo(Math.PI * 80, 9);
    // The band starts 6 mm under the rim: the flat origin is the rim.
    expect(body.toFlat(0, 6)).toEqual({ x: 0, y: 6, uprightRad: 0 });
    expect(body.areaBounds.y).toBe(6);
    expect(body.flatBounds.height).toBeCloseTo(Math.hypot(110, 0.2), 9);
    expect(body.guides().map((g) => g.kind)).toEqual(["product", "area"]);
    const sectorOnCylinder = { ...template, printAreas: cup12oz.printAreas };
    expect(customizationTemplateSchema.safeParse(sectorOnCylinder).success).toBe(false);
  });
});

describe("areaSamples (BE PrintSurface.areaSamples, ported point for point)", () => {
  const INSET = 0.01;

  it("a rectangle: 11 points along each side, corners included, 0.01 mm inside the area", () => {
    const front = createSurfaces(bagM).byCode.FRONT!;
    const samples = front.areaSamples();
    expect(samples).toHaveLength(44); // i = 0..10, four points per step
    const area = front.areaBounds;
    const xs = samples.map((p) => p.x);
    const ys = samples.map((p) => p.y);
    expect(Math.min(...xs)).toBeCloseTo(area.x + INSET, 9);
    expect(Math.min(...ys)).toBeCloseTo(area.y + INSET, 9);
    expect(Math.max(...xs)).toBeCloseTo(area.x + area.width - INSET, 9);
    expect(Math.max(...ys)).toBeCloseTo(area.y + area.height - INSET, 9);
    expect(samples.every((p) => front.contains(p))).toBe(true);
  });

  it("the cup's sector: 33 points on each band arc and 9 pairs across", () => {
    const body = createSurfaces(cup12oz).byCode.BODY!;
    const samples = body.areaSamples();
    expect(samples).toHaveLength(2 * 33 + 2 * 9);
    expect(samples.every((p) => body.contains(p))).toBe(true);
    // Inset 0.01 mm from the arcs: radii trimOuter - 0.01 and trimInner + 0.01 about the apex.
    const model = cup12oz.model;
    if (model.kind !== "parametric-cup") throw new Error("cup expected");
    const { trimOuterMm, trimInnerMm, sweepRad } = cupSector(model);
    const apex = body.apexMm!;
    const radii = samples.map((p) => Math.hypot(p.x - apex.x, p.y - apex.y));
    expect(Math.max(...radii)).toBeCloseTo(trimOuterMm - INSET, 9);
    expect(Math.min(...radii)).toBeCloseTo(trimInnerMm + INSET, 9);
    // Inset 0.01 mm along the radial edges too: at radius r the angles run from −sweep/2 + 0.01/r to
    // sweep/2 − 0.01/r (angle 0 = straight up from the apex).
    const gaps = samples.map((p) => {
      const r = Math.hypot(p.x - apex.x, p.y - apex.y);
      const phi = Math.atan2(p.x - apex.x, apex.y - p.y);
      return { start: phi - (-sweepRad / 2 + INSET / r), end: sweepRad / 2 - INSET / r - phi };
    });
    expect(Math.min(...gaps.map((g) => g.start))).toBeCloseTo(0, 9);
    expect(Math.min(...gaps.map((g) => g.end))).toBeCloseTo(0, 9);
  });
});
