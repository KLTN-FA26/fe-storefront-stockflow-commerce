import { printAreaCodeSchema, type PrintAreaCode } from "../template/schema";
import { emptySurface } from "./factory";
import { groupIdOf, layerUnits, normalizeGroups, ungrouped } from "./groups";
import {
  MAX_ELEMENTS_PER_SURFACE,
  type Background,
  type DesignDocument,
  type DesignElement,
  type Stroke,
  type SurfaceContent,
} from "./schema";

/**
 * Pure document commands. Each returns a new document that shares every untouched surface and
 * element by reference, and returns the *same* document when nothing changes (unknown id or
 * surface, no-op patch, element cap reached), so callers can skip recording a history step with
 * `next === doc`. A surface the document lacks is created, empty, only when a command adds to it.
 */

/** How far a duplicate sits from its source on both axes, in mm. */
const DUPLICATE_OFFSET_MM = 5;

function updateSurface(
  doc: DesignDocument,
  code: PrintAreaCode,
  change: (surface: SurfaceContent) => SurfaceContent,
): DesignDocument {
  const current = doc.surfaces[code] ?? emptySurface();
  const next = change(current);
  if (next === current) return doc;
  return { ...doc, surfaces: { ...doc.surfaces, [code]: next } };
}

function findElement(surface: SurfaceContent, id: string) {
  const index = surface.elements.findIndex((element) => element.id === id);
  const element = surface.elements[index];
  return element ? { index, element } : undefined;
}

function insertAt<T>(items: readonly T[], index: number, ...added: T[]): T[] {
  const at = Math.max(0, Math.min(index, items.length));
  return [...items.slice(0, at), ...added, ...items.slice(at)];
}

function replaceAt<T>(items: readonly T[], index: number, item: T): T[] {
  return items.map((existing, i) => (i === index ? item : existing));
}

/**
 * Add `elements`, together, at `index` (default: on top). All or none: a surface without room for every one of them is
 * returned unchanged.
 */
export function addElements(
  doc: DesignDocument,
  code: PrintAreaCode,
  elements: readonly DesignElement[],
  index?: number,
): DesignDocument {
  return updateSurface(doc, code, (surface) => {
    if (elements.length === 0) return surface;
    if (surface.elements.length + elements.length > MAX_ELEMENTS_PER_SURFACE) return surface;
    const at = index ?? surface.elements.length;
    return { ...surface, elements: insertAt(surface.elements, at, ...elements) };
  });
}

/** Add `element` at `index` (default: on top). A full surface is returned unchanged. */
export const addElement = (
  doc: DesignDocument,
  code: PrintAreaCode,
  element: DesignElement,
  index?: number,
): DesignDocument => addElements(doc, code, [element], index);

/** `element` with `patch` merged in; the same one when nothing changes. */
function patched(element: DesignElement, patch: Partial<DesignElement>): DesignElement {
  const current: Record<string, unknown> = element;
  const changes = Object.entries(patch).filter(([key]) => key !== "id" && key !== "type");
  if (changes.every(([key, value]) => Object.is(current[key], value))) return element;
  return Object.fromEntries(
    Object.entries({ ...current, ...Object.fromEntries(changes) }).filter(
      ([, value]) => value !== undefined,
    ),
  ) as DesignElement;
}

/**
 * Shallow-merge each element's patch into it. `id` and `type` never change. Setting an optional field
 * (`wrap`, `outline`) to `undefined` removes it, as the optional types allow.
 */
export function updateElements(
  doc: DesignDocument,
  code: PrintAreaCode,
  patches: ReadonlyMap<string, Partial<DesignElement>>,
): DesignDocument {
  return updateSurface(doc, code, (surface) => {
    const elements = surface.elements.map((element) => {
      const patch = patches.get(element.id);
      return patch ? patched(element, patch) : element;
    });
    return elements.every((element, i) => element === surface.elements[i])
      ? surface
      : { ...surface, elements };
  });
}

/** `updateElements` for one element. */
export const updateElement = (
  doc: DesignDocument,
  code: PrintAreaCode,
  id: string,
  patch: Partial<DesignElement>,
): DesignDocument => updateElements(doc, code, new Map([[id, patch]]));

/** Remove elements; a text left alone in its group is a loose text again. */
export function removeElements(
  doc: DesignDocument,
  code: PrintAreaCode,
  ids: readonly string[],
): DesignDocument {
  return updateSurface(doc, code, (surface) => {
    const elements = surface.elements.filter((element) => !ids.includes(element.id));
    return elements.length === surface.elements.length
      ? surface
      : { ...surface, elements: normalizeGroups(elements) };
  });
}

export const removeElement = (
  doc: DesignDocument,
  code: PrintAreaCode,
  id: string,
): DesignDocument => removeElements(doc, code, [id]);

/**
 * One step up (`+1`, towards the top) or down (`-1`) the layers. A text of a group moves among the group's parts; with
 * `whole` its group moves, as a loose element does, past the next layer: an element, or a whole group.
 */
export function restackElement(
  doc: DesignDocument,
  code: PrintAreaCode,
  id: string,
  step: 1 | -1,
  whole = false,
): DesignDocument {
  return updateSurface(doc, code, (surface) => {
    const units = layerUnits(surface.elements);
    const at = units.findIndex((unit) => unit.some((element) => element.id === id));
    const unit = units[at];
    if (!unit) return surface;
    if (unit.length > 1 && !whole) {
      const swapped = swap(
        unit,
        unit.findIndex((element) => element.id === id),
        step,
      );
      return swapped
        ? { ...surface, elements: units.map((u, i) => (i === at ? swapped : u)).flat() }
        : surface;
    }
    const moved = swap(units, at, step);
    return moved ? { ...surface, elements: moved.flat() } : surface;
  });
}

/** `items` with the one at `index` and its neighbour `step` away changed places; `null` at the end. */
function swap<T>(items: readonly T[], index: number, step: 1 | -1): T[] | null {
  const item = items[index];
  const other = items[index + step];
  if (item === undefined || other === undefined) return null;
  return items.map((existing, i) => (i === index ? other : i === index + step ? item : existing));
}

/**
 * Copy an element just above its source, nudged 5 mm on both axes. The copy of a part of a group is a loose text, above
 * the group. A full surface is unchanged.
 */
export function duplicateElement(
  doc: DesignDocument,
  code: PrintAreaCode,
  id: string,
  newId: string,
): DesignDocument {
  return updateSurface(doc, code, (surface) => {
    const found = findElement(surface, id);
    if (!found || surface.elements.length >= MAX_ELEMENTS_PER_SURFACE) return surface;
    const { u, v } = found.element.placement;
    const groupId = groupIdOf(found.element);
    const above = surface.elements.findIndex(
      (el, i) => i > found.index && (groupId === undefined || groupIdOf(el) !== groupId),
    );
    const at = above < 0 ? surface.elements.length : above;
    const copy: DesignElement = {
      ...ungrouped(found.element),
      id: newId,
      placement: {
        ...found.element.placement,
        u: u + DUPLICATE_OFFSET_MM,
        v: v + DUPLICATE_OFFSET_MM,
      },
    };
    return { ...surface, elements: insertAt(surface.elements, at, copy) };
  });
}

export function setBackground(
  doc: DesignDocument,
  code: PrintAreaCode,
  background: Background,
): DesignDocument {
  return updateSurface(doc, code, (surface) =>
    surface.background === background ? surface : { ...surface, background },
  );
}

/**
 * Apply one background to every surface the document has. In a design in one ink, the colours that background had on
 * its own face go with it.
 */
export function setBackgroundAll(doc: DesignDocument, background: Background): DesignDocument {
  const colouredGround = Object.values(doc.surfaces).find(
    (surface) => surface?.background === background,
  )?.colouredGround;
  return printAreaCodeSchema.options.reduce(
    (acc, code) =>
      acc.surfaces[code]
        ? updateSurface(acc, code, (surface) =>
            surface.background === background
              ? surface
              : { ...surface, background, ...(colouredGround ? { colouredGround } : {}) },
          )
        : acc,
    doc,
  );
}

/** Replace surface `to` with a copy of `from` (background and elements); `newId` mints each copy's id, and each group's. */
export function copySurface(
  doc: DesignDocument,
  from: PrintAreaCode,
  to: PrintAreaCode,
  newId: () => string,
): DesignDocument {
  const source = doc.surfaces[from];
  if (!source || from === to) return doc;
  return updateSurface(doc, to, () => ({
    ...source,
    elements: copyElements(source.elements, newId),
  }));
}

/** The elements under ids of their own, and their groups too: a copy never moves with what it was copied from. */
export function copyElements<T extends DesignElement>(
  elements: readonly T[],
  newId: () => string,
): T[] {
  const groups = new Map<string, string>();
  return elements.map((element) => {
    const copy = { ...element, id: newId() };
    const groupId = groupIdOf(element);
    if (groupId === undefined) return copy;
    const copied = groups.get(groupId) ?? newId();
    groups.set(groupId, copied);
    return { ...copy, groupId: copied };
  });
}

/** Append a stroke to a drawing element; any other kind of element is left alone. */
export function appendStroke(
  doc: DesignDocument,
  code: PrintAreaCode,
  drawingId: string,
  stroke: Stroke,
): DesignDocument {
  return updateSurface(doc, code, (surface) => {
    const found = findElement(surface, drawingId);
    if (found?.element.type !== "drawing") return surface;
    const drawing = { ...found.element, strokes: [...found.element.strokes, stroke] };
    return { ...surface, elements: replaceAt(surface.elements, found.index, drawing) };
  });
}
