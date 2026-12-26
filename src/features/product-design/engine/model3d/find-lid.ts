import type { Object3D } from "three";

import { authorName } from "./find-print-meshes";

/**
 * The lid of a box in its file: the outermost node named `lid`. Its origin lies on the hinge and its X axis along
 * it, and all that moves with the lid hangs below it, so turning that one node opens the box. `null` for a box that
 * stays shut.
 */
export function findLid(root: Object3D): Object3D | null {
  if (authorName(root) === "lid") return root;
  for (const child of root.children) {
    const found = findLid(child);
    if (found) return found;
  }
  return null;
}
