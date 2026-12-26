import {
  type CanvasTexture,
  Mesh,
  MeshBasicMaterial,
  type MeshStandardMaterial,
  type Object3D,
} from "three";

import { cordsOf, findCords } from "./cords";
import { asInk, inkOn } from "./ink";
import { isClear, offTable } from "./off-table";
import { inOwnSpace, meshesOf } from "./own-space";
import { inRoom, type Shared } from "./paper";
import { isSheer, SHEER } from "./sheer";
import { holdOf, type Product, type Thing } from "./things";

/** A product that is ready for the hand. */
export type Worn = {
  root: Object3D;
  thing: Thing;
  /** How much of the light it stops: 1 for paper, less for clear plastic. */
  solid: number;
  /** Draws a bag's cords tight, gathered in the hand from 0 to 1, or lets them stand as they do on an empty bag. */
  pull: ((gathered: number | undefined) => void) | undefined;
  free(): void;
};

type Dresser = { shared: Shared; anisotropy: number };

/**
 * What is drawn first of all that one sees through goes by its middle, and so the far side of a cup of clear plastic could
 * lie on the ink like a fog: the ink comes after all of its walls, and their depth after the ink.
 */
const ORDER = { ink: 1, depth: 2 } as const;

/**
 * One sees through clear plastic, and yet a finger is before it or behind it: its walls go into the depth all the same, after
 * everything else is drawn.
 */
function intoDepth(mesh: Mesh, only: MeshBasicMaterial): Mesh {
  const wall = new Mesh(mesh.geometry, only);
  wall.renderOrder = ORDER.depth;
  wall.frustumCulled = false;
  return wall;
}

/** Builds a product and dresses it for the hand: its paper in the room's light, with the ink over it. */
export async function wear(product: Product, { shared, anisotropy }: Dresser): Promise<Worn> {
  const { root, inks, free } = await product.build();
  const { body } = product;
  inOwnSpace(root);
  offTable(root);
  const cords = findCords(root, body.height);
  // a bag's creases are in its model
  const folded = cords ? undefined : body;

  const solid = Math.min(1, ...inks.map(({ paper }) => [paper?.material].flat()[0]?.opacity ?? 1));

  const made: { dispose(): void }[] = [];
  const keep = <T extends { dispose(): void }>(one: T) => {
    made.push(one);
    return one;
  };
  const arts = new Map<HTMLCanvasElement, CanvasTexture>();
  const layers = new Map<Mesh, MeshStandardMaterial>();
  for (const { layer, paper, art } of inks) {
    const texture = arts.get(art) ?? keep(asInk(art, anisotropy));
    arts.set(art, texture);
    layers.set(layer, keep(inkOn(layer, paper, texture, shared, folded)).material);
  }
  const depth = keep(new MeshBasicMaterial({ colorWrite: false, transparent: true }));
  const clear: Mesh[] = [];
  for (const mesh of meshesOf(root)) {
    const ink = layers.get(mesh);
    const paper = mesh.material as MeshStandardMaterial | MeshStandardMaterial[];
    const dress = (one: MeshStandardMaterial) =>
      keep(inRoom(one, shared, folded, isSheer(one) ? SHEER : undefined));
    if (!ink && isClear(paper)) clear.push(mesh);
    mesh.material = ink ?? (Array.isArray(paper) ? paper.map(dress) : dress(paper));
    // a layer waits unseen until there is something to print
    if (ink) Object.assign(mesh, { visible: true, renderOrder: ORDER.ink });
    mesh.frustumCulled = false;
  }
  for (const mesh of clear) root.add(intoDepth(mesh, depth));

  const sizes = new Map([...arts].map(([art]) => [art, `${art.width}x${art.height}`]));
  const hush = product.onPaint?.((art) => {
    const texture = arts.get(art);
    if (!texture) return;
    const size = `${art.width}x${art.height}`;
    // a picture of another size needs new room on the graphics card, else only its pixels are sent again
    if (sizes.get(art) !== size) texture.dispose();
    sizes.set(art, size);
    texture.needsUpdate = true;
  });
  return {
    root,
    thing: { body, cords, hold: holdOf(body, cords) },
    solid,
    pull: cords && cordsOf(root, cords),
    free() {
      hush?.();
      for (const one of made) one.dispose();
      free();
    },
  };
}
