import {
  anchoredPlacement,
  arcOffsetU,
  clampPlacement,
  copySurface,
  duplicateElement,
  groupElement,
  groupIdOf,
  groupParts,
  inksOfElement,
  layerUnits,
  moveGroup,
  releaseInks,
  removeElements,
  restackElement,
  surfaceSnapTargets,
  updateElement,
  updateElements,
  type DesignDocument,
  type DesignElement,
  type EditorController,
  type Placement,
  type PrintAreaCode,
  type PrintSurface,
  type TextElement,
} from "../../engine";
import { duplicateGroup } from "./group-actions";
import { currentSelection, type Selection } from "./selection";
import { STUDIO_ANNOUNCEMENTS } from "./studio-announcer";
import type { StudioServices } from "./studio-context";

/**
 * The edits the stage, the keyboard, the Layers list and the context bar share. Each one
 * reads the editor's state when it runs and is one undo step unless it is given a `gestureId`.
 */

type Services = Pick<StudioServices, "editor" | "surfaces" | "sizer" | "announce">;

/** The placement scale an element may take, from a handle or the context bar. */
export const SCALE_RANGE = { min: 0.05, max: 20 } as const;

/** Degrees in (−180, 180]. */
export function normalizeDeg(deg: number) {
  const turned = ((deg % 360) + 360) % 360;
  return turned > 180 ? turned - 360 : turned;
}

/** Moving, turning, resizing and deleting need an editable design and an unlocked element. */
export const canTransform = (editor: EditorController, element: DesignElement) =>
  !editor.store.getState().readOnly && !element.locked;

const gesture = (gestureId: string | undefined) =>
  gestureId === undefined ? undefined : { gestureId };

const samePlacement = (a: Placement, b: Placement) =>
  a.u === b.u && a.v === b.v && a.rotationDeg === b.rotationDeg && a.scale === b.scale;

/** A scale for a group's box that keeps every part of it in the range one element may take. */
function groupScale(parts: readonly TextElement[], scale: number): number {
  const scales = parts.map((part) => part.placement.scale);
  const least = SCALE_RANGE.min / Math.min(...scales);
  const most = SCALE_RANGE.max / Math.max(...scales);
  return Math.min(Math.max(scale, least), most);
}

/**
 * Patches the selection; `placement` is kept on the surface with `clampPlacement`. A placement equal
 * to the current one is no change (a nudge against the edge records no undo step). On a group the
 * placement is its box's: the parts go with it (`moveGroup`), none kept on the surface by itself, so
 * they never change places; anything else in the patch is given to every part.
 */
export function patchElement(
  editor: EditorController,
  { code, surface, element, parts }: Selection,
  { placement, ...rest }: Partial<DesignElement>,
  gestureId?: string,
) {
  const to = placement && clampPlacement(placement, surface);
  const placements =
    to && parts
      ? moveGroup(parts, element.placement, { ...to, scale: groupScale(parts, to.scale) }, surface)
      : new Map(to ? [[element.id, to]] : []);
  editor.apply((doc) => {
    const patches = new Map<string, Partial<DesignElement>>();
    for (const { id, placement: now } of doc.surfaces[code]?.elements ?? []) {
      if (id !== element.id && !parts?.some((part) => part.id === id)) continue;
      const next = placements.get(id);
      patches.set(id, next ? { ...rest, placement: samePlacement(now, next) ? now : next } : rest);
    }
    return updateElements(doc, code, patches);
  }, gesture(gestureId));
}

/**
 * Patches a text. In a group the edge it is aligned to stays where it is whatever the edit does to its size (docs 12
 * BR-28), so a longer word does not run into its neighbour; one more line goes below.
 */
export function patchText(
  { editor, sizer }: Pick<StudioServices, "editor" | "sizer">,
  { code, surface, element }: Selection & { element: TextElement },
  patch: Partial<TextElement>,
  gestureId?: string,
) {
  editor.apply((doc) => {
    const now = doc.surfaces[code]?.elements.find((el) => el.id === element.id);
    if (now?.type !== "text") return doc;
    if (now.groupId === undefined) return updateElement(doc, code, now.id, patch);
    const keepTop = patch.content !== undefined;
    const placement = anchoredPlacement(now, { ...now, ...patch }, surface, sizer, keepTop);
    return updateElement(doc, code, now.id, { ...patch, placement });
  }, gesture(gestureId));
}

/**
 * The placement moved `dx` mm right and `dy` mm down in the surface's upright frame at the
 * element, as the product reads there. On the cup that is `dx` mm along the circumference at the
 * element's own radius (`u` is arc length at the mid radius, so it moves by `dx · Rm / R`) and
 * `dy` mm down the slant; on a flat face it is `u + dx`, `v + dy`.
 */
function nudgedPlacement(p: Placement, surface: PrintSurface, dx: number, dy: number): Placement {
  return { ...p, u: arcOffsetU(surface, { ...p, scale: 1 }, dx), v: p.v + dy };
}

/** The placement on the visible centre line of the surface across (`u`) or down (`v`). */
export function centredPlacement(p: Placement, surface: PrintSurface, axis: "u" | "v"): Placement {
  const [acrossCentre, downCentre] = surfaceSnapTargets(surface, []);
  return axis === "u" ? { ...p, u: acrossCentre?.u ?? p.u } : { ...p, v: downCentre?.v ?? p.v };
}

/** Nudges the selection (kept on the surface; against the edge it is no change). */
export function nudgeSelection(services: Services, dx: number, dy: number): boolean {
  const selection = currentSelection(services);
  if (!selection || !canTransform(services.editor, selection.element)) return false;
  const placement = nudgedPlacement(selection.element.placement, selection.surface, dx, dy);
  patchElement(services.editor, selection, { placement });
  return true;
}

export function removeSelection(services: Services): boolean {
  const selection = currentSelection(services);
  if (!selection || !canTransform(services.editor, selection.element)) return false;
  // The inks it alone used go with it, in the same step (an undo brings both back).
  const { code, element, parts = [element] } = selection;
  services.editor.apply((doc) =>
    releaseInks(
      removeElements(
        doc,
        code,
        parts.map(({ id }) => id),
      ),
      parts.flatMap(inksOfElement),
    ),
  );
  services.announce(STUDIO_ANNOUNCEMENTS.elementRemoved);
  return true;
}

/** A copy just above the selection (kept on the surface), which becomes the selection. */
export function duplicateSelection(services: Services): boolean {
  const { editor } = services;
  const selection = currentSelection(services);
  if (!selection || editor.store.getState().readOnly) return false;
  const { code, surface, element, parts } = selection;
  if (parts) return duplicateGroup(editor, { ...selection, parts });
  const copyId = editor.newId();
  editor.apply((doc) => {
    const copied = duplicateElement(doc, code, element.id, copyId);
    const copy = copied.surfaces[code]?.elements.find((el) => el.id === copyId);
    if (!copy) return copied;
    return updateElement(copied, code, copyId, {
      placement: clampPlacement(copy.placement, surface),
    });
  });
  if (editor.store.getState().document.surfaces[code]?.elements.some((el) => el.id === copyId)) {
    editor.select(copyId);
  }
  return true;
}

/** One step up (`+1`, towards the top) or down (`-1`) the layers; with `whole`, the group the element is in. */
export const restackLayer = (
  editor: EditorController,
  code: PrintAreaCode,
  id: string,
  step: 1 | -1,
  whole = false,
) => editor.apply((doc) => restackElement(doc, code, id, step, whole));

export function restackSelection(services: Services, step: 1 | -1): boolean {
  const { editor } = services;
  const { activeSurface, selectedId, groupSelected, readOnly } = editor.store.getState();
  if (selectedId === null || readOnly) return false;
  restackLayer(editor, activeSurface, selectedId, step, groupSelected);
  return true;
}

type Range = readonly [number, number];

/** Takes a value from its place in the one range to the same place in the other. */
const ontoRange =
  ([s0, s1]: Range, [t0, t1]: Range) =>
  (value: number) =>
    s1 === s0 ? t0 : t0 + ((value - s0) * (t1 - t0)) / (s1 - s0);

/**
 * Replaces face `to` with a copy of face `from` (background and elements). Each copied element
 * keeps its place relative to the face's width and height (R55): `u` and `v` are mapped
 * proportionally from the source's ranges onto the target's, then the placement is kept on `to`. A
 * logo centred on a bag's 260 mm front lands centred on its 120 mm gusset, one centred on a box's
 * lid in the middle of its lower front. A group goes over as one, so its parts keep their distances.
 */
export function copyFace(
  { editor, surfaces, sizer }: Pick<Services, "editor" | "surfaces" | "sizer">,
  from: PrintAreaCode,
  to: PrintAreaCode,
) {
  const source = surfaces.byCode[from];
  const target = surfaces.byCode[to];
  if (!source || !target) return;
  const mapU = ontoRange(source.uRange, target.uRange);
  const mapV = ontoRange(source.vRange, target.vRange);
  editor.apply((doc): DesignDocument => {
    const copied = copySurface(doc, from, to, editor.newId);
    const content = copied.surfaces[to];
    if (copied === doc || !content) return copied;
    const mapped = (p: Placement) => clampPlacement({ ...p, u: mapU(p.u), v: mapV(p.v) }, target);
    const elements = layerUnits(content.elements).flatMap((unit): DesignElement[] => {
      const groupId = groupIdOf(unit[0]);
      if (groupId === undefined)
        return unit.map((element) => ({ ...element, placement: mapped(element.placement) }));
      const parts = groupParts(unit, groupId);
      const { placement } = groupElement(parts, source, sizer);
      const placements = moveGroup(parts, placement, mapped(placement), source, target);
      return parts.map((part) => ({
        ...part,
        placement: placements.get(part.id) ?? part.placement,
      }));
    });
    return { ...copied, surfaces: { ...copied.surfaces, [to]: { ...content, elements } } };
  });
}
