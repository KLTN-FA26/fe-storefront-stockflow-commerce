import { Mesh, Vector3, type Object3D } from "three";

export const FOV_DEG = 22;
/** Air left round the product at the fitting distance. */
const FIT_MARGIN = 1.1;
/** How much larger and smaller than "it just fits" the product may be brought. */
export const MAX_ZOOM_3D = 5;
export const MIN_ZOOM_3D = 0.4;

const DEG = Math.PI / 180;
/** A tall product (a cup, a bag) is seen almost level, a flat one (a bowl, a box) from above, so its top shows. */
const TALL = { ratio: 1.1, elevation: 5 * DEG };
const FLAT = { ratio: 0.45, elevation: 26 * DEG };
/** Points taken round a rim when looking for the distance that fits it. */
const RIM_STEPS = 48;

/**
 * Goes over every point the meshes under `root` are made of, where it stands in the scene (the same vector each
 * time).
 */
export function eachVertex(root: Object3D, visit: (point: Vector3) => void): void {
  root.updateMatrixWorld(true);
  const point = new Vector3();
  root.traverse((object) => {
    if (!(object instanceof Mesh)) return;
    const position = object.geometry.getAttribute("position");
    for (let i = 0; i < (position?.count ?? 0); i++) {
      visit(point.fromBufferAttribute(position, i).applyMatrix4(object.matrixWorld));
    }
  });
}

/**
 * The product as the camera frames it: the upright cylinder that holds it. It is as wide seen from
 * any side, so turning the product never crops it.
 */
export type Framing = { centre: Vector3; radius: number; halfHeight: number };

export function framingOf(root: Object3D): Framing {
  const min = new Vector3(Infinity, Infinity, Infinity);
  const max = new Vector3(-Infinity, -Infinity, -Infinity);
  eachVertex(root, (point) => {
    min.min(point);
    max.max(point);
  });
  if (min.x > max.x) return { centre: new Vector3(), radius: 1, halfHeight: 1 };
  const centre = min.clone().add(max).multiplyScalar(0.5);
  let radius = 0;
  eachVertex(root, (point) => {
    radius = Math.max(radius, Math.hypot(point.x - centre.x, point.z - centre.z));
  });
  return { centre, radius, halfHeight: (max.y - min.y) / 2 };
}

/** How far above the horizon the product is first looked at, in radians: the flatter it is, the higher. */
export function homeElevation({ radius, halfHeight }: Framing): number {
  const ratio = halfHeight / radius;
  const flatness = Math.min(Math.max((TALL.ratio - ratio) / (TALL.ratio - FLAT.ratio), 0), 1);
  return TALL.elevation + (FLAT.elevation - TALL.elevation) * flatness;
}

/**
 * The distance from the product's middle at which all of it is in view, from `elevation` radians
 * above the horizon in a frame of the given width / height. Both rims are followed all round: what
 * lies nearer to the camera looks larger, so the middle of the product alone does not tell.
 */
export function fitDistance(
  { radius, halfHeight }: Framing,
  elevation: number,
  aspect: number,
): number {
  const tanUp = Math.tan((FOV_DEG * DEG) / 2);
  const tanSide = tanUp * aspect;
  const [sin, cos] = [Math.sin(elevation), Math.cos(elevation)];
  let distance = 0;
  for (let i = 0; i < RIM_STEPS; i++) {
    const angle = (i / RIM_STEPS) * 2 * Math.PI;
    const [side, front] = [radius * Math.sin(angle), radius * Math.cos(angle)];
    for (const y of [-halfHeight, halfHeight]) {
      const nearer = y * sin + front * cos;
      const up = y * cos - front * sin;
      const needed = Math.max(Math.abs(side) / tanSide, Math.abs(up) / tanUp);
      distance = Math.max(distance, nearer + FIT_MARGIN * needed);
    }
  }
  return distance;
}

/** Where the camera is about the product: its angles (radians) and how much closer than fitting it is. */
export type View = { azimuth: number; elevation: number; zoom: number };

/** Zoom is counted from the product's outside, not its middle: twice the zoom is twice as large on screen. */
export const distanceAt = ({ radius }: Framing, fit: number, zoom: number): number =>
  radius + (fit - radius) / zoom;

export const zoomAt = ({ radius }: Framing, fit: number, distance: number): number =>
  (fit - radius) / Math.max(distance - radius, 1e-6);

export const clampZoom = (zoom: number): number =>
  Math.min(Math.max(zoom, MIN_ZOOM_3D), MAX_ZOOM_3D);

/** What is framed `share` (0 to 1) of the way from one state of the product to another. */
export const framingBetween = (from: Framing, to: Framing, share: number): Framing => ({
  centre: from.centre.clone().lerp(to.centre, share),
  radius: from.radius + (to.radius - from.radius) * share,
  halfHeight: from.halfHeight + (to.halfHeight - from.halfHeight) * share,
});

/** The view `share` (0 to 1) of the way from one to another, turning the short way round. */
export function viewBetween(from: View, to: View, share: number): View {
  const half = Math.PI;
  const turn = ((((to.azimuth - from.azimuth + half) % (2 * half)) + 2 * half) % (2 * half)) - half;
  return {
    azimuth: from.azimuth + turn * share,
    elevation: from.elevation + (to.elevation - from.elevation) * share,
    zoom: from.zoom * (to.zoom / from.zoom) ** share,
  };
}
