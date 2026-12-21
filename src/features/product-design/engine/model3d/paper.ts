import { Color, type Material, type Object3D } from "three";

import type { Hex } from "../document/schema";
import type { PrintAreaCode } from "../template/schema";
import { findPrintObjects } from "./find-print-meshes";

// SF-05 (owner decision 2026-12-21): the 2D editor shows each print area on the colour of the stock
// the `.glb` gives its print mesh (`stock:<code>`), as the 3D view does, so white artwork on brown
// kraft is seen in 2D too. The stock's colour only: no ink is simulated, and the print file, the
// colour count and the previews do not read it.

const colourOf = (material: Material | undefined): Hex | null => {
  if (!material || !("color" in material) || !(material.color instanceof Color)) return null;
  // A see-through stock (clear PET, frosted PP) shows what is behind it, not a colour of its own.
  if (material.transparent && material.opacity < 1) return null;
  // `getHexString` answers sRGB, as a canvas paints.
  return `#${material.color.getHexString()}`;
};

/** The colour of each print mesh's own material, by print area; areas without one are left out. */
export function paperColours(root: Object3D): Partial<Record<PrintAreaCode, Hex>> {
  const colours: Partial<Record<PrintAreaCode, Hex>> = {};
  for (const { printAreaCode, mesh } of findPrintObjects(root)) {
    const material = mesh?.material;
    const colour = colourOf(Array.isArray(material) ? material[0] : material);
    if (colour) colours[printAreaCode] = colour;
  }
  return colours;
}
