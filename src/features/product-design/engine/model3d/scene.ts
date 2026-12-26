import { DoubleSide, FrontSide, Group, Mesh, type Material, type Object3D } from "three";

import type { SurfaceSet } from "../surfaces";
import type { MeasuredModel, PrintAreaCode } from "../template/schema";
import { createMaterials, type ProductMaterials } from "../viewer3d/materials";
import {
  lightBase,
  printLayer,
  type ModelScene,
  type PrintMesh,
  type PrintTarget,
} from "../viewer3d/scene-parts";
import { disposeMaterials, materialsOf } from "./dispose";
import { findLid } from "./find-lid";
import { findPrintObjects, type PrintObject } from "./find-print-meshes";
import { Model3dError } from "./load";
import { printGeometry } from "./print-uv";
import type { Model3dRef } from "./schema";

type Mapped = PrintTarget & { name: string; mesh: Mesh };

/** Whether `object` hangs under `ancestor`, and so moves with it. */
function isBelow(object: Object3D, ancestor: Object3D): boolean {
  for (let at = object.parent; at; at = at.parent) if (at === ancestor) return true;
  return false;
}

/**
 * The mesh of one print area: the object the ref names, with exactly one mesh below it. More than
 * one such object is `MESH_MISSING`: the file would show the second one over the artwork. A name on
 * a parent group that holds other print objects (`problem: "parent"`) is only a report, not a
 * second object: what is below it is looked at on its own.
 */
function meshOf(code: PrintAreaCode, meshName: string, objects: PrintObject[]): Mesh {
  const named = objects.filter((o) => o.printAreaCode === code && o.name === meshName);
  const objectsOfName = named.filter((o) => o.problem !== "parent");
  if (objectsOfName.length > 1) {
    throw new Model3dError(
      "MESH_MISSING",
      `File .glb có ${objectsOfName.length} đối tượng cùng tên "${meshName}" cho vùng in ${code}: mỗi vùng in phải có đúng một`,
    );
  }
  const usable = named.find((o) => o.mesh);
  if (usable?.mesh) return usable.mesh;
  if (named.some((o) => o.problem === "multi")) {
    throw new Model3dError(
      "MESH_MISSING",
      `Phần in "${meshName}" của vùng in ${code} có nhiều mesh (nhiều vật liệu): phần in phải dùng một vật liệu`,
    );
  }
  throw new Model3dError(
    "MESH_MISSING",
    named.length > 0
      ? `Phần in "${meshName}" của vùng in ${code} không có mesh nào`
      : `File .glb không có mesh "${meshName}" cho vùng in ${code}`,
  );
}

/** Finds the mesh of every print area of the template; a print area it cannot find is `MESH_MISSING`. */
function resolveMapped(root: Group, ref: Model3dRef, surfaces: SurfaceSet): Mapped[] {
  const objects = findPrintObjects(root);
  return surfaces.order.map((code) => {
    const entry = ref.surfaces.find((s) => s.printAreaCode === code);
    if (!entry) {
      throw new Model3dError("MESH_MISSING", `Model 3D chưa gán mesh cho vùng in ${code}`);
    }
    const surface = surfaces.byCode[code];
    if (!surface) {
      throw new Model3dError("INVALID_MODEL", `Mẫu in không có vùng in ${code}`);
    }
    return { code, surface, name: entry.meshName, mesh: meshOf(code, entry.meshName, objects) };
  });
}

/** Files' own materials get freed with the scene's bundle: the viewer already calls `materials.dispose()`. */
function withFileMaterials(
  materials: ProductMaterials,
  fileMaterials: Set<Material>,
): ProductMaterials {
  return {
    ...materials,
    dispose() {
      materials.dispose();
      disposeMaterials(fileMaterials);
    },
  };
}

/**
 * Turns a loaded `.glb` (`loadGlb`, in mm) into the scene the viewer shows, the same shape that
 * `buildModelScene` gives for the parametric model of `model` (the template's).
 *
 * The storefront only displays: it does not measure the file or compare it with the template (that
 * is checked at upload, in the back-office). It requires, for every print area of the template, a
 * mapped object in the file that holds exactly one mesh (`MESH_MISSING`, naming the print area),
 * and a mesh `printGeometry` can map (`INVALID_MODEL`). Every `printGeometry` is computed before
 * the loaded tree is touched, so nothing is changed when a check fails.
 *
 * Ownership: when this throws, the caller still owns `root` and must free it (`disposeGlbTree`); on
 * success the scene owns it (`disposeGlbScene`, or `materials.dispose()` plus the geometries).
 * Children of a mapped print node are kept: they are re-attached to its parent, in place.
 *
 * Result: `group` holds the loaded tree as it is - every mesh with the file's own material, print meshes included
 * (kltn-docs 01 §4.10, 2026-12-02: the stock is the file's) - plus one `-print` layer per mapped print mesh, which
 * carries the geometry of `printGeometry` (world space, so on an identity transform). A layer starts hidden; the
 * viewer gives it the print material, a transparent layer of ink over the file's mesh, when the artwork arrives.
 * `meshes` lists every mesh of the group; `printMeshes` only the layers; `materials` is `createMaterials` for the
 * template's stock (its `print`), whose `dispose()` also frees the file's own materials and textures. The layers of
 * what moves with a box's `lid` hang under it, so its print turns with it.
 */
export function buildGlbScene(
  root: Group,
  ref: Model3dRef,
  model: MeasuredModel,
  surfaces: SurfaceSet,
): ModelScene {
  const mapped = resolveMapped(root, ref, surfaces);

  const geometries = mapped.map((m) => {
    try {
      return printGeometry(m.mesh, { code: m.code, surface: m.surface }, model);
    } catch (error) {
      throw new Model3dError(
        "INVALID_MODEL",
        `Không tính được UV cho vùng in ${m.code} (${m.name}): ${error instanceof Error ? error.message : String(error)}`,
      );
    }
  });

  // ---- nothing can fail from here: lay the print layers over the file's meshes ----------------
  // kltn-docs 01 §4.10 (2026-12-02): the file is the truth of what the product is made of. Its print meshes stay as
  // they are, material and all; the artwork is a transparent layer over each, never a repaint in a stock of our own.
  const sheet = model.kind === "parametric-bag";
  const productMaterials = createMaterials(model.material, sheet ? { side: DoubleSide } : {});

  const group = new Group();
  group.add(root);
  lightBase(group, model);
  const lid = model.kind === "parametric-box" ? findLid(root) : null;
  const printMeshes: PrintMesh[] = [];
  mapped.forEach(({ code, surface, name, mesh }, i) => {
    // A bag face's layer is front-side only, as its print: the inside never takes or picks the artwork.
    const layer = printLayer(
      new Mesh(
        geometries[i]!,
        sheet ? productMaterials.onlySide(FrontSide) : productMaterials.base,
      ),
    );
    layer.name = `${name}-print`;
    group.add(layer);
    // `attach` leaves it where it is.
    if (lid && isBelow(mesh, lid)) lid.attach(layer);
    printMeshes.push({ code, surface, mesh: layer });
  });

  // Every material of the file stays in use: freed with the scene.
  const fileMaterials = new Set<Material>();
  root.traverse((object) => {
    if (object instanceof Mesh) materialsOf(object).forEach((m) => fileMaterials.add(m));
  });

  const meshes: Mesh[] = [];
  group.traverse((object) => {
    if (object instanceof Mesh) meshes.push(object);
  });
  return {
    group,
    meshes,
    materials: withFileMaterials(productMaterials, fileMaterials),
    printMeshes,
    lid,
  };
}

/**
 * Frees what a scene from `buildGlbScene` owns: every geometry, the print and base materials, the
 * file's own materials and their textures. The artwork textures belong to the caller.
 */
export function disposeGlbScene(scene: ModelScene) {
  const geometries = new Set<Mesh["geometry"]>();
  scene.group.traverse((object) => {
    if (object instanceof Mesh) geometries.add(object.geometry);
  });
  geometries.forEach((geometry) => geometry.dispose());
  scene.materials.dispose();
  scene.group.removeFromParent();
}
