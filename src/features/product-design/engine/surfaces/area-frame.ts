import type { PathCmd, RectMm } from "../geometry/types";
import type { PrintSurface, SurfaceSet } from "./types";

function shiftPath(path: PathCmd[], dx: number, dy: number): PathCmd[] {
  return path.map((cmd) => {
    switch (cmd.c) {
      case "M":
      case "L":
        return { ...cmd, x: cmd.x + dx, y: cmd.y + dy };
      case "A":
        return { ...cmd, cx: cmd.cx + dx, cy: cmd.cy + dy };
      default:
        return cmd;
    }
  });
}

/**
 * The same surface with its flat origin at the print area's top-left and `flatBounds` the area's
 * box: what the design file is drawn on, one page per print area at the area's size (BE
 * `PrintFileGeometry`, owner decision 2026-12-01). `u`/`v` are unchanged, so a placement lands where
 * it did in the editor.
 */
export function areaFramed(surface: PrintSurface): PrintSurface {
  const { x: dx, y: dy, width, height } = surface.areaBounds;
  const flatBounds: RectMm = { x: 0, y: 0, width, height };
  const toProduct = (p: { x: number; y: number }) => ({ x: p.x + dx, y: p.y + dy });
  return {
    ...surface,
    flatBounds,
    areaBounds: flatBounds,
    ...(surface.apexMm ? { apexMm: { x: surface.apexMm.x - dx, y: surface.apexMm.y - dy } } : {}),
    toFlat: (u, v) => {
      const p = surface.toFlat(u, v);
      return { ...p, x: p.x - dx, y: p.y - dy };
    },
    fromFlat: (x, y) => surface.fromFlat(x + dx, y + dy),
    contains: (p) => surface.contains(toProduct(p)),
    areaSamples: () => surface.areaSamples().map((p) => ({ x: p.x - dx, y: p.y - dy })),
    outline: () => shiftPath(surface.outline(), -dx, -dy),
    productOutline: () => shiftPath(surface.productOutline(), -dx, -dy),
    guides: () =>
      surface.guides().map((guide) => ({ ...guide, path: shiftPath(guide.path, -dx, -dy) })),
    uvOf: (x, y) => [x / width, 1 - y / height],
  };
}

/** Every surface of `set` framed to its print area. */
export function areaFramedSet(set: SurfaceSet): SurfaceSet {
  const byCode: SurfaceSet["byCode"] = Object.fromEntries(
    set.order.flatMap((code) => {
      const surface = set.byCode[code];
      return surface ? [[code, areaFramed(surface)]] : [];
    }),
  );
  return { order: set.order, byCode };
}
