import type { Group, Mesh, Object3D } from "three";

import {
  buildGlbScene,
  disposeGlbScene,
  disposeGlbTree,
  loadGlb,
  type Model3dRef,
} from "../model3d";
import { authorName } from "../model3d/find-print-meshes";
import type { SurfaceSet } from "../surfaces";
import type { MeasuredModel, PrintAreaCode } from "../template/schema";
import { buildModelScene, type ModelScene } from "./scene-parts";

/** The product with its artwork, built for another scene than the studio's own: whoever takes it may change it, and frees it. */
export type ProductCopy = {
  /** In mm: it stands on y = 0, and the side the home view faces looks to +z. */
  root: Object3D;
  /** The layers of ink, each with the mesh it lies on and the canvas its UVs point into. */
  inks: { layer: Mesh; paper: Mesh | undefined; art: HTMLCanvasElement }[];
  free(): void;
};

export type ProductCopySource = {
  model: MeasuredModel;
  surfaces: SurfaceSet;
  model3d: Model3dRef | null;
  /** The painted texture of a print area, if there is one yet. */
  artOf: (code: PrintAreaCode) => HTMLCanvasElement | undefined;
  /** Where round a cup's band the home view looks, from the seam (`homeAround`). */
  around: number;
};

/** The product's own file where it has one that works, else the model built from its figures: what the 3D view shows too. */
async function sceneOf({ model, surfaces, model3d }: ProductCopySource): Promise<ModelScene> {
  if (model3d) {
    let root: Group | undefined;
    try {
      root = await loadGlb(model3d.url);
      return buildGlbScene(root, model3d, model, surfaces);
    } catch {
      if (root) disposeGlbTree(root);
    }
  }
  return buildModelScene(model, surfaces);
}

/** A layer is named after the mesh it lies on; in a file that name may be on the mesh's parent. */
function paperUnder(layer: Mesh, meshes: readonly Mesh[]): Mesh | undefined {
  const name = layer.name.replace(/-print$/, "");
  return meshes.find((mesh) =>
    [mesh, mesh.parent].some((object) => object !== null && authorName(object) === name),
  );
}

export async function buildProductCopy(source: ProductCopySource): Promise<ProductCopy> {
  const scene = await sceneOf(source);
  // The band's axis angle α = 2π·around sits at (−sin α, ·, −cos α) (`cup-mesh.ts`).
  scene.group.rotation.y = Math.PI * (1 - 2 * source.around);
  return {
    root: scene.group,
    inks: scene.printMeshes.flatMap(({ code, mesh }) => {
      const art = source.artOf(code);
      return art ? [{ layer: mesh, paper: paperUnder(mesh, scene.meshes), art }] : [];
    }),
    free: () => disposeGlbScene(scene),
  };
}
