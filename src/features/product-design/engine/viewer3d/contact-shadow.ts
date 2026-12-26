import {
  CanvasTexture,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Vector3,
  type Object3D,
} from "three";

import { eachVertex } from "./framing";
import { canvasContext } from "./materials";

/** Pixels across the shadow's picture: it has no edge that a finer one would show. */
const PICTURE_SIZE = 128;
/** Just below the product, so that the two never share a depth. */
const LIFT_MM = 0.1;
/** How dark the ground is where the product meets it. */
const STRENGTH = 0.34;
/** What stands on the ground: this share of the product's height, from the bottom up. */
const FOOT_SHARE = 0.05;
/** How far past the foot the shadow reaches: half the product's height, but never this much of its width. */
const REACH = { ofHeight: 0.5, ofWidth: 0.4 } as const;
/** The corners of a round foot are no farther from its middle than its sides are, to within this. */
const ROUND = 1.05;

/** What a product stands on, seen from above, in mm: its middle, half its sides, and whether it is round. */
export type Foot = { x: number; z: number; halfX: number; halfZ: number; round: boolean };

/** The foot of `product` and how far its shadow reaches from there. */
export function footOf(product: Object3D): { foot: Foot; reach: number } {
  const min = new Vector3(Infinity, Infinity, Infinity);
  const max = new Vector3(-Infinity, -Infinity, -Infinity);
  eachVertex(product, (point) => {
    min.min(point);
    max.max(point);
  });
  const height = max.y - min.y;
  const low = new Vector3(Infinity, 0, Infinity);
  const high = new Vector3(-Infinity, 0, -Infinity);
  const standing: { x: number; z: number }[] = [];
  eachVertex(product, ({ x, y, z }) => {
    if (y > min.y + height * FOOT_SHARE) return;
    low.set(Math.min(low.x, x), 0, Math.min(low.z, z));
    high.set(Math.max(high.x, x), 0, Math.max(high.z, z));
    standing.push({ x, z });
  });
  const [x, z] = [(low.x + high.x) / 2, (low.z + high.z) / 2];
  const [halfX, halfZ] = [(high.x - low.x) / 2, (high.z - low.z) / 2];
  const farthest = standing.reduce((far, p) => Math.max(far, Math.hypot(p.x - x, p.z - z)), 0);
  return {
    foot: { x, z, halfX, halfZ, round: farthest <= Math.max(halfX, halfZ) * ROUND },
    reach: Math.min(
      height * REACH.ofHeight,
      Math.max(max.x - min.x, max.z - min.z) * REACH.ofWidth,
    ),
  };
}

/**
 * How dark the ground is `x`, `z` mm from the middle of the foot: most up to its edge, not at all `reach` mm past
 * it.
 */
export function shadowAt(foot: Foot, reach: number, x: number, z: number): number {
  const corner = foot.round ? Math.min(foot.halfX, foot.halfZ) : 0;
  const pastX = Math.max(Math.abs(x) - foot.halfX + corner, 0);
  const pastZ = Math.max(Math.abs(z) - foot.halfZ + corner, 0);
  const past = Math.max(Math.hypot(pastX, pastZ) - corner, 0) / reach;
  return past >= 1 ? 0 : STRENGTH * (1 - past) ** 2;
}

/** The shadow as a picture of the ground from `foot` to `reach` mm past it on every side; null without a 2D context. */
function picture(foot: Foot, reach: number): CanvasTexture | null {
  const surface = canvasContext(PICTURE_SIZE);
  if (!surface) return null;
  const [canvas, ctx] = surface;
  const image = ctx.createImageData(PICTURE_SIZE, PICTURE_SIZE);
  const across = (index: number, half: number) =>
    ((index + 0.5) / PICTURE_SIZE - 0.5) * 2 * (half + reach);
  for (let row = 0; row < PICTURE_SIZE; row++) {
    for (let column = 0; column < PICTURE_SIZE; column++) {
      const dark = shadowAt(foot, reach, across(column, foot.halfX), across(row, foot.halfZ));
      image.data[(row * PICTURE_SIZE + column) * 4 + 3] = Math.round(dark * 255);
    }
  }
  ctx.putImageData(image, 0, 0);
  return new CanvasTexture(canvas);
}

/** The soft shadow on the ground, in the shape of the foot of what stands on it. */
export class ContactShadow {
  private material: MeshBasicMaterial | null = null;

  /** The shadow of `product`, or null where its picture cannot be drawn. It takes the place of the one made before. */
  under(product: Object3D): Mesh | null {
    const { foot, reach } = footOf(product);
    const map = reach > 0 ? picture(foot, reach) : null;
    if (!map) return null;
    this.dispose();
    this.material = new MeshBasicMaterial({ map, transparent: true, depthWrite: false });
    const sides = new PlaneGeometry((foot.halfX + reach) * 2, (foot.halfZ + reach) * 2);
    const shadow = new Mesh(sides, this.material);
    shadow.rotation.x = -Math.PI / 2;
    shadow.position.set(foot.x, -LIFT_MM, foot.z);
    shadow.renderOrder = -1;
    return shadow;
  }

  dispose(): void {
    this.material?.map?.dispose();
    this.material?.dispose();
    this.material = null;
  }
}
