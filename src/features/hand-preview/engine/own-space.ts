import { BufferAttribute, type BufferGeometry, Light, Matrix4, Mesh, type Object3D } from "three";

/** The name an author gave a part in the file: the loader keeps it beside the one that it makes of it. */
const nameOf = (node: Object3D | null) => String(node?.userData.name ?? node?.name ?? "");

/** Whether a mesh, or what it belongs to, has a name of this kind. */
export const isNamed = (mesh: Object3D, kind: RegExp) =>
  kind.test(nameOf(mesh)) || kind.test(nameOf(mesh.parent));

/** The meshes of a model, or those with a name of this kind. */
export function meshesOf(model: Object3D, kind?: RegExp): Mesh[] {
  const found: Mesh[] = [];
  model.traverse((node) => {
    if (node instanceof Mesh && (!kind || isNamed(node, kind))) found.push(node);
  });
  return found;
}

const STILL = new Matrix4();

/** Turns every triangle round: a mirrored one shows its back. */
function turnRound(geometry: BufferGeometry) {
  const { count } = geometry.getAttribute("position");
  const corners = geometry.index?.array ?? Array.from({ length: count }, (_, i) => i);
  const turned = new Uint32Array(corners);
  for (let i = 0; i + 2 < turned.length; i += 3)
    turned.set([corners[i + 2]!, corners[i + 1]!, corners[i]!], i);
  geometry.setIndex(new BufferAttribute(turned, 1));
}

/**
 * Writes the places of a model's parts into their points, so that every mesh lies in the thing's own space: the folds of a
 * box, the shade of the table and the cords are all read off the points as they are. The lights that a model brings along
 * for the table it was made for go.
 */
export function inOwnSpace(root: Object3D) {
  root.updateMatrixWorld(true);
  const nodes: Object3D[] = [];
  root.traverse((node) => nodes.push(node));
  for (const node of nodes) {
    if (node instanceof Light) node.removeFromParent();
    if (!(node instanceof Mesh) || node.matrixWorld.equals(STILL)) continue;
    node.geometry = node.geometry.clone().applyMatrix4(node.matrixWorld);
    if (node.matrixWorld.determinant() < 0) turnRound(node.geometry);
  }
  for (const node of nodes) {
    node.position.set(0, 0, 0);
    node.quaternion.identity();
    node.scale.set(1, 1, 1);
  }
  root.updateMatrixWorld(true);
}
