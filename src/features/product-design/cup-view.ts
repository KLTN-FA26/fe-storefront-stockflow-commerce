import type { CupModel } from "./engine/template/schema";
import type { PrintOption } from "./print-option-schema";

// The cup seen from a little above, drawn from its own numbers (SF-2 launcher): the wall, the opening, the printed
// band and what a print choice prints on it, wrapped round the wall. Units are mm; the view box is the caller's.
// A point on the wall at angle θ round the axis (0 faces the viewer, as the front frame does; the seam is at π, BE
// `PrintFrames`) and height h above the base sits at x = r(h)·sin(θ − VIEW), y = (H − h) + TILT·r(h)·cos(θ − VIEW).

const TILT = 0.24;
/** The angle that faces the viewer: straight at the front frame, so a one-side print sits centred on the cup. */
const VIEW = 0;
const STEPS = 48;
const HALF = Math.PI / 2;

export type CupView = {
  /** [x, y, width, height] of everything drawn. */
  box: [number, number, number, number];
  shadow: string;
  body: string;
  opening: string;
  rim: string;
  /** The band's top and bottom edges on the near side. */
  bandEdges: string[];
  /** The far wall's shade, so the wall reads round. */
  shade: string;
  /** What the choice prints, on the near side. */
  printed: string[];
};

const round = (n: number) => Math.round(n * 100) / 100;

function geometry(model: CupModel) {
  const H = model.heightMm;
  const rt = model.topDiameterMm / 2;
  const rb = model.bottomDiameterMm / 2;
  const slant = Math.hypot(H, rt - rb);
  const radius = (h: number) => rb + ((rt - rb) * h) / H;
  /** Height above the base of a point `s` mm down the wall from the rim. */
  const heightAt = (s: number) => H - (s * H) / slant;
  const point = (theta: number, h: number) => ({
    x: radius(h) * Math.sin(theta - VIEW),
    y: H - h + TILT * radius(h) * Math.cos(theta - VIEW),
  });
  return { H, rt, rb, slant, heightAt, point, radius };
}

type Geometry = ReturnType<typeof geometry>;

function trace(points: { x: number; y: number }[], close = false): string {
  const d = points.map((p, i) => `${i === 0 ? "M" : "L"}${round(p.x)} ${round(p.y)}`).join("");
  return close ? `${d}Z` : d;
}

const sweep = (from: number, to: number) =>
  Array.from({ length: STEPS + 1 }, (_, i) => from + ((to - from) * i) / STEPS);

/** The wall between angles [a, b] (clipped to the near side) and heights [h0, h1], as a closed outline. */
function patch(g: Geometry, a: number, b: number, h0: number, h1: number): string | null {
  const from = Math.max(a, VIEW - HALF);
  const to = Math.min(b, VIEW + HALF);
  if (to - from < 1e-3) return null;
  const top = sweep(from, to).map((t) => g.point(t, h1));
  const bottom = sweep(to, from).map((t) => g.point(t, h0));
  return trace([...top, ...bottom], true);
}

/** The angle ranges a layout prints: one frame in front, two at the sides, or all round. */
function printedAngles(option: PrintOption, rMid: number): [number, number][] {
  const span = (limit: number) =>
    Math.min(option.frameWidthMm != null ? option.frameWidthMm / rMid : limit, limit);
  switch (option.printLayout) {
    case "ONE_SIDE": {
      const w = span(2 * Math.PI) / 2;
      return [[-w, w]];
    }
    case "TWO_SIDES": {
      const w = span(Math.PI) / 2;
      return [
        [-HALF - w, -HALF + w],
        [HALF - w, HALF + w],
      ];
    }
    default:
      return [[-Math.PI, Math.PI]];
  }
}

/** The cup of `model` with what `option` prints. */
export function cupView(model: CupModel, option: PrintOption): CupView {
  const g = geometry(model);
  const { H, rt, rb } = g;
  const bandTop = g.heightAt(model.bandTopOffsetMm);
  const bandBottom = g.heightAt(g.slant - model.bandBottomOffsetMm);
  const bandSlant = g.slant - model.bandTopOffsetMm - model.bandBottomOffsetMm;
  const frameSlant = Math.min(option.frameHeightMm ?? bandSlant, bandSlant);
  const frameTopS = model.bandTopOffsetMm + (bandSlant - frameSlant) / 2;
  const frameTop = g.heightAt(frameTopS);
  const frameBottom = g.heightAt(frameTopS + frameSlant);
  const rMid = g.radius((bandTop + bandBottom) / 2);

  const ring = (h: number, from: number, to: number) => sweep(from, to).map((t) => g.point(t, h));
  const body = trace(
    [
      g.point(VIEW - HALF, H),
      ...ring(0, VIEW - HALF, VIEW + HALF),
      g.point(VIEW + HALF, H),
      ...ring(H, VIEW + HALF, VIEW + HALF + Math.PI),
    ],
    true,
  );
  const shadowY = H + TILT * rb * 0.35;
  const rx = rb * 1.25;
  const ry = TILT * rx * 0.9;
  const shadow = `M${round(-rx)} ${round(shadowY)}A${round(rx)} ${round(ry)} 0 1 0 ${round(rx)} ${round(shadowY)}A${round(rx)} ${round(ry)} 0 1 0 ${round(-rx)} ${round(shadowY)}Z`;
  const printed = printedAngles(option, rMid)
    .map(([a, b]) => patch(g, a, b, frameBottom, frameTop))
    .filter((d): d is string => d !== null);
  const pad = rt * 0.12;
  return {
    box: [
      round(-rt - pad),
      round(-TILT * rt - pad),
      round(2 * (rt + pad)),
      round(shadowY + ry + TILT * rt + 2 * pad),
    ],
    shadow,
    body,
    opening: trace(ring(H, 0, 2 * Math.PI), true),
    rim: trace(ring(H, VIEW - HALF, VIEW + HALF)),
    bandEdges: [
      trace(ring(bandTop, VIEW - HALF, VIEW + HALF)),
      trace(ring(bandBottom, VIEW - HALF, VIEW + HALF)),
    ],
    shade: patch(g, VIEW + 0.55, VIEW + HALF, 0, H) ?? "",
    printed,
  };
}
