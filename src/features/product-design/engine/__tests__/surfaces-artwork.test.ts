import { describe, expect, it } from "vitest";

import { emptyDocument } from "../document/factory";
import { buildDesignBrief } from "../export/brief/model";
import { elementOutline, isWrapped } from "../geometry/element";
import { areaFramedSet, createSurfaces, cupSector, medianStretch } from "../surfaces";
import { printedWidthMm } from "../viewer3d/cup-mesh";
import type { CupModel } from "../template/schema";
import { bagM, cup12oz, FONTS, imageEl, sizer, textEl } from "./fixtures";

// The artwork form of a tapered cup is the print method's (BE `PrintArtwork`, owner decision N1): FLAT_DEVELOPED
// lays the wall out as its sector, RECT_MEDIAN as a rectangle as wide as the wall's median circumference and as tall
// as the band - the same (u, v) the sector uses, so an element keeps its place whichever form is drawn.

const model = cup12oz.model as CupModel;
const sector = createSurfaces(cup12oz).byCode.BODY!;
const rect = createSurfaces(cup12oz, "RECT_MEDIAN").byCode.BODY!;

describe("createSurfaces — artwork form of a tapered cup", () => {
  it("RECT_MEDIAN draws the cup body as a rect over the sector's own u and v ranges", () => {
    expect(sector.kind).toBe("sector");
    expect(rect.kind).toBe("rect");
    expect(rect.uRange[0]).toBe(0);
    expect(rect.uRange[1]).toBeCloseTo(sector.uRange[1], 9);
    expect(rect.vRange[0]).toBeCloseTo(sector.vRange[0], 9);
    expect(rect.vRange[1]).toBeCloseTo(sector.vRange[1], 9);
  });

  it("the page is the wall's median circumference by the band (BE around × band)", () => {
    const s = cupSector(model);
    expect(rect.areaBounds.width).toBeCloseTo(
      (Math.PI * (model.topDiameterMm + model.bottomDiameterMm)) / 2,
      6,
    );
    expect(rect.areaBounds.height).toBeCloseTo(s.trimOuterMm - s.trimInnerMm, 6);
  });

  it("toFlat and fromFlat undo each other, and the band's edges are on the area", () => {
    const [u0, u1] = rect.uRange;
    const [v0, v1] = rect.vRange;
    const mid = rect.toFlat((u0 + u1) / 2, (v0 + v1) / 2);
    expect(rect.fromFlat(mid.x, mid.y)).toEqual({ u: (u0 + u1) / 2, v: (v0 + v1) / 2 });
    expect(rect.contains(rect.toFlat(u0, v0))).toBe(true);
    expect(rect.contains(rect.toFlat(u1, v1))).toBe(true);
    expect(rect.contains(rect.toFlat(u1 + 1, v1))).toBe(false);
  });

  it("a straight cup and a bag are the same whatever the form", () => {
    const straight = {
      ...cup12oz,
      model: { ...model, bottomDiameterMm: model.topDiameterMm },
    };
    const a = createSurfaces(straight).byCode.BODY!;
    const b = createSurfaces(straight, "RECT_MEDIAN").byCode.BODY!;
    expect([a.kind, b.kind]).toEqual(["rect", "rect"]);
    expect(b.areaBounds).toEqual(a.areaBounds);
    const bag = createSurfaces(bagM, "RECT_MEDIAN");
    expect(bag.order.map((code) => bag.byCode[code]!.areaBounds)).toEqual(
      createSurfaces(bagM).order.map((code) => createSurfaces(bagM).byCode[code]!.areaBounds),
    );
  });
});

describe("printedWidthMm — the art wrapped back onto the cup in 3D", () => {
  it("is the surface's u span whatever the form: the rect is bent round the cone, not stretched to the rim", () => {
    expect(printedWidthMm(model, rect)).toBeCloseTo(rect.uRange[1] - rect.uRange[0], 9);
    expect(printedWidthMm(model, sector)).toBeCloseTo(sector.uRange[1] - sector.uRange[0], 9);
  });
});

describe("the print file and the brief under RECT_MEDIAN", () => {
  it("the print page of the cup body is around × band, as the BE's PrintFileGeometry expects", () => {
    const page = areaFramedSet(createSurfaces(cup12oz, "RECT_MEDIAN")).byCode.BODY!.flatBounds;
    expect(page.width).toBeCloseTo(rect.uRange[1] - rect.uRange[0], 9);
    expect(page.height).toBeCloseTo(rect.vRange[1] - rect.vRange[0], 9);
  });

  it("the brief measures across from the cup's front, the middle of the rect, as on the sector", () => {
    const front = (rect.uRange[0] + rect.uRange[1]) / 2;
    const doc = emptyDocument(cup12oz);
    doc.surfaces.BODY = {
      background: { kind: "none" },
      elements: [
        imageEl("logo", { placement: { u: front + 10, v: 50, rotationDeg: 0, scale: 0.5 } }),
      ],
    };
    const brief = (surfaces: ReturnType<typeof createSurfaces>) =>
      buildDesignBrief({
        title: "Ly",
        template: cup12oz,
        surfaces,
        document: doc,
        report: { result: "Pass", issues: [] },
        sizer,
        fonts: FONTS,
        version: 1,
        exportedAt: "10:00 18/12/2026",
        checksum: "ab".repeat(32),
      }).areas[0]!.elements[0]!;
    expect(brief(createSurfaces(cup12oz, "RECT_MEDIAN")).acrossMm).toBeCloseTo(10, 6);
    expect(brief(createSurfaces(cup12oz)).acrossMm).toBeCloseTo(10, 6);
  });
});

describe("medianStretch — how much the RECT_MEDIAN art grows near the rim and shrinks near the base on the cup", () => {
  it("cup12oz: about 18 % larger at the band's top, 17 % smaller at its bottom", () => {
    expect(medianStretch(model)).toEqual({ topPct: 18, bottomPct: 17 });
  });
});

describe("an old element bent to the wall (wrap: true) on the RECT_MEDIAN wall", () => {
  const placement = { u: 120, v: 30, rotationDeg: 0, scale: 0.5 };
  const bent = imageEl("logo", { placement, wrap: true });
  const rigid = imageEl("logo", { placement });

  it("is drawn and measured straight on the rect, as the BE measures it; it still bends on the sector", () => {
    expect(isWrapped(bent, rect)).toBe(false);
    expect(isWrapped(textEl("t", { placement, wrap: true }), rect)).toBe(false);
    expect(elementOutline(bent, rect, sizer(bent))).toEqual(
      elementOutline(rigid, rect, sizer(rigid)),
    );
    expect(isWrapped(bent, sector)).toBe(true);
    expect(elementOutline(bent, sector, sizer(bent))).not.toEqual(
      elementOutline(rigid, sector, sizer(rigid)),
    );
  });
});

describe("the brief names the artwork form of a tapered cup's wall", () => {
  const artwork = (template: typeof cup12oz, surfaces: ReturnType<typeof createSurfaces>) =>
    buildDesignBrief({
      title: "Ly",
      template,
      surfaces,
      document: emptyDocument(template),
      report: { result: "Pass", issues: [] },
      sizer,
      fonts: FONTS,
      version: 1,
      exportedAt: "10:00 19/12/2026",
      checksum: "ab".repeat(32),
    }).artworkForm;

  it("RECT_MEDIAN: the rect's size, that the shop bends it, and how much it grows and shrinks on the cup", () => {
    const text = artwork(cup12oz, createSurfaces(cup12oz, "RECT_MEDIAN"));
    expect(text).toMatch(/^Chữ nhật 235,6 × 97 mm theo đường giữa thân ly: xưởng in tự bẻ cong/);
    expect(text).toContain("gần miệng to hơn khoảng 18%, gần đáy nhỏ hơn khoảng 17%");
  });

  it("FLAT_DEVELOPED: the sector printed flat and formed", () => {
    expect(artwork(cup12oz, createSurfaces(cup12oz))).toMatch(/^Hình quạt trải phẳng của thân ly/);
  });

  it("a straight cup and a bag have one form: nothing to say", () => {
    const straight = { ...cup12oz, model: { ...model, bottomDiameterMm: model.topDiameterMm } };
    expect(artwork(straight, createSurfaces(straight, "RECT_MEDIAN"))).toBeNull();
    expect(artwork(bagM, createSurfaces(bagM, "RECT_MEDIAN"))).toBeNull();
  });
});
