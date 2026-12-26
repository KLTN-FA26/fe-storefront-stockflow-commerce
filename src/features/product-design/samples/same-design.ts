import { designInColour } from "../engine/document/one-ink-design";
import { originalAssetId } from "../engine/document/one-ink";
import type { DesignDocument, DesignElement, SurfaceContent } from "../engine/document/schema";
import type { PrintAreaCode } from "../engine/template/schema";
import { LINE_LAYER, NAME_LAYER } from "./pieces";

/** What lies on a design in its many colours, whichever way it is printed now. */
export type Content = DesignDocument["surfaces"];
export const contentOf = (doc: DesignDocument): Content => designInColour(doc).surfaces;

/** Whether nothing is on the design yet. */
export const isBlank = ({ surfaces }: DesignDocument): boolean =>
  Object.values(surfaces).every(
    ({ background, elements }) => background.kind === "none" && elements.length === 0,
  );

/** Nobody moves a thing by less (mm); from one browser to the next letters are measured that much differently. */
const HAIR = 0.02;

/** Two pieces of a document hold the same, whatever the order of their fields. */
function isSame(a: unknown, b: unknown): boolean {
  if (Object.is(a, b)) return true;
  if (typeof a === "number" && typeof b === "number") return Math.abs(a - b) < HAIR;
  if (typeof a !== "object" || typeof b !== "object" || a === null || b === null) return false;
  const [as, bs] = [Object.entries(a), new Map<string, unknown>(Object.entries(b))];
  // A field that is there without a value says no more than one that is not.
  const said = [...bs.values()].filter((value) => value !== undefined).length;
  const own = as.filter(([, value]) => value !== undefined);
  return own.length === said && own.every(([key, value]) => isSame(value, bs.get(key)));
}

/** `el` without what changes by itself: what the studio reads in an image, and what the customer's words say. */
function settled(el: DesignElement): object {
  if (el.type === "image") {
    const {
      tone: _tone,
      inks: _inks,
      oneInk,
      naturalWidthPx: _w,
      naturalHeightPx: _h,
      ...rest
    } = el;
    return { ...rest, assetId: originalAssetId(el), oneInk: oneInk?.color };
  }
  if (el.type !== "text" || (el.name !== NAME_LAYER && el.name !== LINE_LAYER)) return el;
  const { content: _content, ...rest } = el;
  return rest;
}

type Seen = (el: DesignElement) => object;

function isSameFace(
  a: SurfaceContent | undefined,
  b: SurfaceContent | undefined,
  seen: Seen,
): boolean {
  if (a === b) return true;
  if (!a || !b || a.elements.length !== b.elements.length) return false;
  return (
    isSame(a.background, b.background) &&
    a.elements.every((el, i) => {
      const other = b.elements[i];
      return other !== undefined && (el === other || isSame(seen(el), seen(other)));
    })
  );
}

function isSameEverywhere(a: Content, b: Content, seen: Seen): boolean {
  const codes = new Set([...Object.keys(a), ...Object.keys(b)] as PrintAreaCode[]);
  return [...codes].every((code) => isSameFace(a[code], b[code], seen));
}

/** Whether nobody has changed by hand what `a` was, going to `b`: their own words put into it do not count. */
export const isSameContent = (a: Content, b: Content): boolean => isSameEverywhere(a, b, settled);

/** Whether `b` was laid as `a` was, on another day: the same pieces in the same places, by other ids. */
export const isLaidAlike = (a: Content, b: Content): boolean =>
  isSameEverywhere(a, b, (el) => ({ ...settled(el), id: undefined, groupId: undefined }));
