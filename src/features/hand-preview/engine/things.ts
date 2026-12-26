import type { Mesh, Object3D } from "three";

import type { Body } from "./grip";

/**
 * A bag's cords as they stand on an empty one, millimetres: how high its mouth is over its foot, how high they reach over
 * that, how far apart the legs of a cord are, and how far one cord is from the other.
 */
export type Cords = { mouth: number; loop: number; apart: number; gusset: number };

/** What a hand has to know of a thing. */
export type Thing = {
  body: Body;
  /** In the curled hand, on the open palm, or hanging from the bent fingers. */
  hold: "wrap" | "palm" | "hang";
  cords?: Cords | undefined;
};

/**
 * A layer of ink over the paper of a model: a mesh of its own whose uv points into the picture, which is transparent where
 * nothing is printed. `paper` is the mesh under it.
 */
export type Ink = { layer: Mesh; paper?: Mesh | undefined; art: HTMLCanvasElement };

/** A built product, millimetres: it stands on y = 0 with its front to +z. Whoever takes it may change it, and frees it. */
export type Model = { root: Object3D; inks: readonly Ink[]; free(): void };

/** Something of the shop to hold; the page brings its measures and knows how to build it. */
export type Product = {
  name: string;
  body: Body;
  /** How far round from its front one sees it at first, radians, going to its right. */
  turned?: number;
  build(): Promise<Model>;
  /** Tells of every picture that is painted anew; answers how to stop that. */
  onPaint?: ((tell: (art: HTMLCanvasElement) => void) => () => void) | undefined;
};

/** What a hand can close round, millimetres: as wide as this in its middle, and as high as this at least. */
const GRIPPED = { across: 105, high: 60 } as const;

/** How a hand has something of this shape. */
export function holdOf(body: Body, cords?: Cords): Thing["hold"] {
  if (body.kind === "square") return cords ? "hang" : "palm";
  const across = body.bottom + body.top;
  return across <= GRIPPED.across && body.height >= GRIPPED.high ? "wrap" : "palm";
}
