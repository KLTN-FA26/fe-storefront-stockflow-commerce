import { BufferGeometry, Float32BufferAttribute } from "three";

import { facePlacing } from "../model3d/face-placing";
import type { SurfaceSet } from "../surfaces";
import type { BoxModel, PrintAreaCode } from "../template/schema";

export const BOX_FACES = ["TOP", "FRONT", "BACK", "LEFT", "RIGHT", "BOTTOM"] as const;
export type BoxFace = (typeof BOX_FACES)[number] & PrintAreaCode;

type Point = [x: number, y: number, z: number];

/** The point of a face at the share `s` from its left and `t` from its top edge, seen from outside (`facePlacing`). */
function pointOn(
  code: BoxFace,
  { widthMm: w, depthMm: d, heightMm: h }: BoxModel,
  s: number,
  t: number,
): Point {
  const y = h * (1 - t);
  switch (code) {
    case "FRONT":
      return [w * (s - 0.5), y, d / 2];
    case "BACK":
      return [w * (0.5 - s), y, -d / 2];
    case "RIGHT":
      return [w / 2, y, d * (0.5 - s)];
    case "LEFT":
      return [-w / 2, y, d * (s - 0.5)];
    case "TOP":
      return [w * (s - 0.5), h, d * (t - 0.5)];
    case "BOTTOM":
      return [w * (s - 0.5), 0, d * (0.5 - t)];
  }
}

const CORNERS = [
  [0, 0],
  [0, 1],
  [1, 0],
  [1, 1],
] as const;

/**
 * The closed box as its six faces (scene units = mm, base at y = 0, front +Z): what is shown until the template's
 * `.glb` is in, and where it cannot be. Each face's UVs map it into its surface's dieline texture; one without a
 * print area gets plain UVs. It has no lid to open: that is only in the file.
 */
export function buildBoxGeometry(
  model: BoxModel,
  surfaces: SurfaceSet,
): Record<BoxFace, BufferGeometry> {
  const faceOf = (code: BoxFace) => {
    const surface = surfaces.byCode[code];
    const { x, y, z } = facePlacing(code, model)!.outward;
    const uvAt = (s: number, t: number): [number, number] => {
      if (!surface) return [s, 1 - t];
      const [[u0, u1], [v0, v1]] = [surface.uRange, surface.vRange];
      const flat = surface.toFlat(u0 + (u1 - u0) * s, v0 + (v1 - v0) * t);
      return surface.uvOf(flat.x, flat.y);
    };
    const geometry = new BufferGeometry();
    const attribute = (values: number[], size: number) => new Float32BufferAttribute(values, size);
    const positions = CORNERS.flatMap(([s, t]) => pointOn(code, model, s, t));
    geometry.setAttribute("position", attribute(positions, 3));
    const normals = CORNERS.flatMap(() => [x, y, z]);
    geometry.setAttribute("normal", attribute(normals, 3));
    const uvs = CORNERS.flatMap(([s, t]) => uvAt(s, t));
    geometry.setAttribute("uv", attribute(uvs, 2));
    geometry.setIndex([0, 1, 2, 1, 3, 2]);
    return geometry;
  };
  return Object.fromEntries(BOX_FACES.map((code) => [code, faceOf(code)])) as Record<
    BoxFace,
    BufferGeometry
  >;
}
