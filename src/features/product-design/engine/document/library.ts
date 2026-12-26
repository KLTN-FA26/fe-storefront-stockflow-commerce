import { normalizeInks } from "./inks";
import type { DesignDocument, Hex, LibraryDrawing, Placement, ShapeElement } from "./schema";

// The document's own copies of the library drawings it uses (docs 12 §4.13): one per key, however often it is used.

export { slotCount } from "./schema";

/** The document holding `drawing` under `key`; the same document when it has it already. */
export function addToLibrary(
  doc: DesignDocument,
  key: string,
  drawing: LibraryDrawing,
): DesignDocument {
  if (doc.library && Object.hasOwn(doc.library, key)) return doc;
  return { ...doc, library: { ...doc.library, [key]: drawing } };
}

/** The keys the document's backgrounds and elements use, hidden elements included (they may be shown again). */
function usedDrawings(doc: DesignDocument): Set<string> {
  const used = new Set<string>();
  for (const surface of Object.values(doc.surfaces)) {
    // The ground a design in one ink had comes back with "Nhiều màu".
    for (const ground of [surface?.background, surface?.colouredGround?.was])
      if (ground?.kind === "pattern") used.add(ground.drawing);
    for (const el of surface?.elements ?? []) if (el.type === "shape") used.add(el.drawing);
  }
  return used;
}

/**
 * The document without the drawings nothing uses; the same document when all are used. Only for a copy that leaves the
 * editor (a save, the draft kept in the browser): pruning the editor's own would lose what an undo brings back.
 */
export function pruneLibrary(doc: DesignDocument): DesignDocument {
  const { library, ...rest } = doc;
  if (!library) return doc;
  const used = usedDrawings(doc);
  const kept = Object.entries(library).filter(([key]) => used.has(key));
  if (kept.length === Object.keys(library).length && kept.length > 0) return doc;
  return kept.length > 0 ? { ...rest, library: Object.fromEntries(kept) } : rest;
}

/** The document as it is sent to be stored: every colour listed as an ink, no unused drawing. */
export const documentForSave = (doc: DesignDocument): DesignDocument =>
  pruneLibrary(normalizeInks(doc));

/** A new shape of `drawing`, as high as its ratio makes it at `widthMm`, named after it. */
export function newShapeElement({
  id,
  drawingKey,
  drawing,
  colors,
  widthMm,
  placement,
  wrap,
}: {
  id: string;
  drawingKey: string;
  drawing: LibraryDrawing;
  colors: Hex[];
  widthMm: number;
  placement: Placement;
  wrap?: boolean;
}): ShapeElement {
  return {
    id,
    type: "shape",
    name: drawing.name,
    hidden: false,
    locked: false,
    opacity: 1,
    placement,
    drawing: drawingKey,
    colors,
    widthMm,
    heightMm: (widthMm * drawing.height) / drawing.width,
    flipX: false,
    flipY: false,
    ...(wrap ? { wrap: true } : {}),
  };
}
