import { sectorBounds } from "../geometry/sector";
import type { PathCmd, PointMm, RectMm } from "../geometry/types";
import type { CupModel, PrintArea } from "../template/schema";
import { createRectSurface } from "./rect";
import { AREA_SAMPLE_INSET_MM } from "./types";
import type { ArtworkForm, PrintSurface } from "./types";

/** Below this top/bottom radius difference the body is unrolled as a cylinder (spec §4.3). */
const CYLINDER_TAPER_MM = 0.5;

/**
 * The cup body (a truncated cone) unrolled into an annular sector (spec §4.3). Radii are measured
 * from the cone's apex: `outer`/`inner` are the rim and base edges, `trim*` the printable band. The
 * band closes exactly once round the cup: no glue flap (owner decision 2026-12-01).
 */
export type CupSector = {
  slantMm: number;
  outerRadiusMm: number;
  innerRadiusMm: number;
  sweepRad: number;
  midRadiusMm: number;
  trimOuterMm: number;
  trimInnerMm: number;
};

export function isCylindricalCup(model: CupModel): boolean {
  return (model.topDiameterMm - model.bottomDiameterMm) / 2 < CYLINDER_TAPER_MM;
}

export function cupSector(model: CupModel): CupSector {
  const rt = model.topDiameterMm / 2;
  const rb = model.bottomDiameterMm / 2;
  const slantMm = Math.hypot(model.heightMm, rt - rb);
  const outerRadiusMm = (rt * slantMm) / (rt - rb);
  const innerRadiusMm = outerRadiusMm - slantMm;
  const trimInnerMm = innerRadiusMm + model.bandBottomOffsetMm;
  return {
    slantMm,
    outerRadiusMm,
    innerRadiusMm,
    sweepRad: (2 * Math.PI * rt) / outerRadiusMm,
    midRadiusMm: (outerRadiusMm + innerRadiusMm) / 2,
    trimOuterMm: outerRadiusMm - model.bandTopOffsetMm,
    trimInnerMm,
  };
}

/** BE `PrintSurface.Sector.areaSamples`: 33 points along each band arc, 9 along each radial edge. */
const ARC_SAMPLE_STEPS = 32;
const RADIAL_SAMPLE_STEPS = 8;

/** Sector angle `φ` (0 = straight up, −y) → `PathCmd` canvas arc angle (0 = +x, towards +y). */
const canvasAngle = (phi: number) => phi - Math.PI / 2;

/** A region in polar form about the apex: radii `inner`–`outer` over the angles `±half`. */
type Band = { inner: number; outer: number };

function createSectorSurface(area: PrintArea, s: CupSector): PrintSurface {
  const half = s.sweepRad / 2;
  const wall: Band = { inner: s.innerRadiusMm, outer: s.outerRadiusMm };
  const band: Band = { inner: s.trimInnerMm, outer: s.trimOuterMm };

  // Apex placed so the whole wall's box starts at the flat origin.
  const box = sectorBounds({ x: 0, y: 0 }, [wall.outer, wall.inner], -half, half);
  const cx = -box.x;
  const cy = -box.y;
  const flatBounds: RectMm = { x: 0, y: 0, width: box.width, height: box.height };
  // BE `CupGeometry.box`: the band's own box, the design file's page.
  const bandBox = sectorBounds({ x: cx, y: cy }, [band.outer, band.inner], -half, half);

  const at = (r: number, phi: number): PointMm => ({
    x: cx + r * Math.sin(phi),
    y: cy - r * Math.cos(phi),
  });
  const polar = (p: PointMm) => {
    const dx = p.x - cx;
    const dy = cy - p.y;
    return { r: Math.hypot(dx, dy), phi: Math.atan2(dx, dy) };
  };
  const arc = (r: number, from: number, to: number, ccw: boolean): PathCmd => ({
    c: "A",
    cx,
    cy,
    r,
    start: canvasAngle(from),
    end: canvasAngle(to),
    ccw,
  });
  const path = ({ inner, outer }: Band): PathCmd[] => [
    { c: "M", ...at(outer, -half) },
    arc(outer, -half, half, false),
    { c: "L", ...at(inner, half) },
    arc(inner, half, -half, true),
    { c: "Z" },
  ];

  return {
    code: area.code,
    kind: "sector",
    flatBounds,
    areaBounds: bandBox,
    uRange: [0, s.sweepRad * s.midRadiusMm],
    vRange: [s.outerRadiusMm - s.trimOuterMm, s.outerRadiusMm - s.trimInnerMm],
    apexMm: { x: cx, y: cy },
    toFlat: (u, v) => {
      const phi = u / s.midRadiusMm - half;
      return { ...at(s.outerRadiusMm - v, phi), uprightRad: phi };
    },
    fromFlat: (x, y) => {
      const { r, phi } = polar({ x, y });
      return { u: (phi + half) * s.midRadiusMm, v: s.outerRadiusMm - r };
    },
    contains: (p) => {
      const { r, phi } = polar(p);
      return r >= band.inner && r <= band.outer && phi >= -half && phi <= half;
    },
    areaSamples: () => {
      const outer = band.outer - AREA_SAMPLE_INSET_MM;
      const inner = band.inner + AREA_SAMPLE_INSET_MM;
      const points: PointMm[] = [];
      for (const r of [outer, inner]) {
        const a = -half + AREA_SAMPLE_INSET_MM / r;
        const b = half - AREA_SAMPLE_INSET_MM / r;
        for (let i = 0; i <= ARC_SAMPLE_STEPS; i++)
          points.push(at(r, a + ((b - a) * i) / ARC_SAMPLE_STEPS));
      }
      for (let i = 0; i <= RADIAL_SAMPLE_STEPS; i++) {
        const r = inner + ((outer - inner) * i) / RADIAL_SAMPLE_STEPS;
        points.push(
          at(r, -half + AREA_SAMPLE_INSET_MM / r),
          at(r, half - AREA_SAMPLE_INSET_MM / r),
        );
      }
      return points;
    },
    outline: () => path(band),
    productOutline: () => path(wall),
    guides: () => [
      { kind: "product", path: path(wall) },
      { kind: "area", path: path(band) },
    ],
    uvOf: (x, y) => [x / flatBounds.width, 1 - y / flatBounds.height],
  };
}

/**
 * The cup body's print surface. `u` is arc length at the mid radius (front of the cup at the
 * centre), `v` the distance from the rim along the slant; a near-straight wall unrolls to a rect
 * of the top circumference. A tapered wall is its sector, or under `RECT_MEDIAN` a rect over the
 * same `u` and `v`.
 */
export function createCupSurface(
  model: CupModel,
  area: PrintArea,
  form: ArtworkForm = "FLAT_DEVELOPED",
): PrintSurface {
  if (!isCylindricalCup(model)) {
    const s = cupSector(model);
    if (form === "FLAT_DEVELOPED") return createSectorSurface(area, s);
    // The same (u, v) as the sector - u the arc at the mid radius, v down the slant from the rim - drawn straight: the
    // page is the wall's median circumference by the band (BE `PrintArtwork` RECT_MEDIAN, `around()` × `band()`).
    return createRectSurface({
      code: area.code,
      widthMm: s.sweepRad * s.midRadiusMm,
      heightMm: s.trimOuterMm - s.trimInnerMm,
      productHeightMm: s.slantMm,
      topMm: model.bandTopOffsetMm,
      vOffsetMm: model.bandTopOffsetMm,
    });
  }

  const slantMm = Math.hypot(model.heightMm, (model.topDiameterMm - model.bottomDiameterMm) / 2);
  return createRectSurface({
    code: area.code,
    widthMm: Math.PI * model.topDiameterMm,
    heightMm: slantMm - model.bandTopOffsetMm - model.bandBottomOffsetMm,
    productHeightMm: slantMm,
    topMm: model.bandTopOffsetMm,
    vOffsetMm: model.bandTopOffsetMm,
  });
}

/**
 * How much a RECT_MEDIAN artwork grows near the rim and shrinks near the base once bent round the cup, in whole per cent:
 * `u` runs along the wall's mid radius, so at the band's top edge the art is `trimOuter / mid` as wide, at its bottom
 * edge `trimInner / mid`. The studio says it beside the rect wall (the 3D view shows it).
 */
export function medianStretch(model: CupModel): { topPct: number; bottomPct: number } {
  const s = cupSector(model);
  return {
    topPct: Math.round((s.trimOuterMm / s.midRadiusMm - 1) * 100),
    bottomPct: Math.round((1 - s.trimInnerMm / s.midRadiusMm) * 100),
  };
}
