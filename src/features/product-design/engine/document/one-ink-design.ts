import type { PrintAreaCode } from "../template/schema";
import { colourUnder, platesOf } from "./ink-under";
import {
  colouredAgain,
  drawingInInk,
  isDarkInk,
  prints,
  putAside,
  recoloured,
  remembered,
  shownInInk,
  underOf,
  type InkPlan,
  type Since,
} from "./in-ink";
import { hexReadsWhite, inksOfBackground, normalizeInks, releaseInks, usedColours } from "./inks";
import { imagesOf } from "./one-ink";
import {
  MAX_INKS,
  type Background,
  type DesignDocument,
  type DesignElement,
  type DesignLibrary,
  type Hex,
  type SurfaceContent,
} from "./schema";

// "1 màu" for the whole design: every colour becomes the one ink, or the bare stock. The colours before stay on each
// element (`coloured`), each face (`colouredGround`) and the ink list (`oneInk.inks`), so "Nhiều màu" gives the design
// back as it was.

const BLACK: Hex = "#000000";

/**
 * The ink a design starts in, or an image of it: the one its texts, shapes, grounds and images in one ink are printed
 * in already, when it is a dark one; else black, which a logo is drawn in when it has one colour.
 */
export function firstInk(doc: DesignDocument): Hex {
  const ofImages = imagesOf(doc).flatMap(({ element: { oneInk, hidden } }) =>
    oneInk && !hidden ? [oneInk.color] : [],
  );
  const inks = new Set([...usedColours(doc), ...ofImages].filter((hex) => !hexReadsWhite(hex)));
  const [only, ...others] = inks;
  return only && others.length === 0 && isDarkInk(only) ? only : BLACK;
}

/** `ground` in the ink. */
function groundInInk(ground: Background, library: DesignLibrary, plan: InkPlan): Background {
  if (ground.kind === "none") return ground;
  if (ground.kind === "color") return { kind: "color", color: plan.color };
  const art = library[ground.drawing];
  return art ? { ...ground, colors: drawingInInk(art, null, plan) } : { kind: "none" };
}

/** Whether a design turned to one ink keeps `ground` under what lies on it: a pale one would come out as a dark one. */
function staysUnder(ground: Background, hasElements: boolean, { whiteStock }: InkPlan) {
  const dark = inksOfBackground(ground).some(isDarkInk);
  // Without bare white, nothing shows on a ground in the design's only ink.
  return ground.kind === "color" ? dark && (whiteStock || !hasElements) : dark || !hasElements;
}

type Change = (surface: SurfaceContent, code: PrintAreaCode) => SurfaceContent;

/** The document with each surface changed by `change`; the same one when none is. */
function mapSurfaces(doc: DesignDocument, change: Change): DesignDocument {
  let changed = false;
  const surfaces: DesignDocument["surfaces"] = {};
  for (const code of Object.keys(doc.surfaces) as PrintAreaCode[]) {
    const surface = doc.surfaces[code];
    if (!surface) continue;
    const next = change(surface, code);
    surfaces[code] = next;
    changed ||= next !== surface;
  }
  return changed ? { ...doc, surfaces } : doc;
}

/** `surface` with its elements in the ink, from the bottom up: each shows on what is below it. */
function elementsInInk(
  surface: SurfaceContent,
  library: DesignLibrary,
  plan: InkPlan,
  since: (id: string, under: Hex | null) => Since,
): SurfaceContent {
  const elements: DesignElement[] = [];
  for (const el of surface.elements) {
    const on = underOf(el, elements, library, surface.background);
    elements.push(shownInInk(el, on, since(el.id, on.under), plan));
  }
  return elements.every((el, i) => el === surface.elements[i]) ? surface : { ...surface, elements };
}

/**
 * The colour the element `id` of `surface` lies on (`null`: the bare stock); `undefined` when it has no such
 * element.
 */
function underId({ elements, background }: SurfaceContent, id: string, library: DesignLibrary) {
  const at = elements.findIndex((el) => el.id === id);
  const element = elements[at];
  return element && underOf(element, elements.slice(0, at), library, background).under;
}

/** The colour the element `id` of the face `code` lies on; `null`: the bare stock. */
export function colourBehind(doc: DesignDocument, code: PrintAreaCode, id: string): Hex | null {
  const surface = doc.surfaces[code];
  return (surface && underId(surface, id, doc.library ?? {})) ?? null;
}

/** The colour what comes next at `at` on the face `code` will lie on; `null`: the bare stock. */
export function colourAt(
  { surfaces, library = {} }: DesignDocument,
  code: PrintAreaCode,
  at: { u: number; v: number },
): Hex | null {
  const surface = surfaces[code];
  return surface ? colourUnder(at, surface.elements, library, surface.background).under : null;
}

/** `surface` on the ground `now`; `was` is the one it gets back in many colours. */
const withGround = (surface: SurfaceContent, was: Background, now: Background): SurfaceContent => ({
  ...surface,
  background: now,
  colouredGround: { was, now: now.kind },
});

/** `ground` of a face in the colours it had: the one let go is back, a pattern keeps the size it has by now. */
function groundAgain(ground: Background, kept: SurfaceContent["colouredGround"]): Background {
  if (!kept || kept.now !== ground.kind) return ground;
  const { was } = kept;
  if (ground.kind !== "pattern" || was.kind !== "pattern") return was;
  return ground.drawing === was.drawing ? { ...ground, colors: was.colors } : ground;
}

const showsAny = ({ elements }: SurfaceContent) => elements.some((el) => !el.hidden);

/** `surface` with its ground in the ink; a plain one goes where nothing would show on it (`staysUnder`). */
function groundKept(
  surface: SurfaceContent,
  library: DesignLibrary,
  plan: InkPlan,
): SurfaceContent {
  const { background: ground, colouredGround } = surface;
  const inked = inksOfBackground(ground).every((hex) => prints(hex, plan));
  const hides = ground.kind === "color" && !plan.whiteStock && showsAny(surface);
  if (inked && !hides) return surface;
  const own = inked ? groundAgain(ground, colouredGround) : ground;
  return withGround(surface, own, hides ? { kind: "none" } : groundInInk(ground, library, plan));
}

/**
 * The design printed in one ink. Without bare white to show in, what lies on a plate would be lost on it: there the
 * plate is put aside, and with it the ground it kept away from the words.
 */
export function designInOneInk(doc: DesignDocument, plan: InkPlan): DesignDocument {
  const library = doc.library ?? {};
  const { print } = doc;
  const { color } = plan;
  // Every ground may have changed.
  const moved = () => "moved" as const;
  const inked = mapSurfaces(doc, ({ background: ground, elements, ...rest }) => {
    const plates = plan.whiteStock ? null : platesOf(elements, library);
    const surface: SurfaceContent = {
      ...rest,
      background: ground,
      elements: elements.map((el) => {
        const kept = remembered(el, plan);
        return plates?.has(el.id) ? putAside(kept) : kept;
      }),
    };
    if (ground.kind === "none") return elementsInInk(surface, library, plan, moved);
    const stays = !plates?.size && staysUnder(ground, showsAny(surface), plan);
    const now: Background = stays ? groundInInk(ground, library, plan) : { kind: "none" };
    return elementsInInk(withGround(surface, ground, now), library, plan, moved);
  });
  return normalizeInks({
    ...inked,
    oneInk: print ? { color, inks: print.inks } : { color },
    ...(print ? { print: { ...print, inks: print.inks.filter((ink) => ink.hex === color) } } : {}),
  });
}

/**
 * The same design when it prints nothing but its one ink; else with what is in other colours (a text of the library, an
 * image, another ground) in that ink too. What came or moved since `before` is made to show where it lies.
 */
export function keptInOneInk(
  doc: DesignDocument,
  plan: InkPlan,
  before?: DesignDocument,
): DesignDocument {
  const library = doc.library ?? {};
  const known = before?.oneInk?.color === plan.color ? before.surfaces : null;
  const next = mapSurfaces(doc, (surface, code) => {
    const was = known?.[code];
    if (was === surface) return surface;
    return elementsInInk(groundKept(surface, library, plan), library, plan, (id, under) => {
      if (!known) return "same";
      const wasUnder = was && underId(was, id, library);
      if (wasUnder === undefined) return "came";
      return wasUnder === under ? "same" : "moved";
    });
  });
  if (next === doc) return doc;
  return releaseInks(next, doc.print?.inks.map((ink) => ink.hex) ?? []);
}

/** The design in another ink: what was in the old one. */
export function designInAnotherInk(doc: DesignDocument, color: Hex): DesignDocument {
  const { oneInk, print } = doc;
  if (!oneInk || oneInk.color === color) return doc;
  const to = (hex: Hex) => (hex === oneInk.color ? color : hex);
  const groundTo = (ground: Background): Background =>
    ground.kind === "color"
      ? { ...ground, color: to(ground.color) }
      : ground.kind === "pattern"
        ? { ...ground, colors: ground.colors.map(to) }
        : ground;
  const next = mapSurfaces(doc, (surface) => ({
    ...surface,
    background: groundTo(surface.background),
    elements: surface.elements.map((el) => recoloured(el, to)),
  }));
  return normalizeInks({
    ...next,
    oneInk: { ...oneInk, color },
    ...(print ? { print: { ...print, inks: print.inks.filter((ink) => ink.hex === color) } } : {}),
  });
}

/** The design in its many colours again, what was added since in the ink it was added in. */
export function designInColour(doc: DesignDocument): DesignDocument {
  const { oneInk, ...rest } = doc;
  if (!oneInk) return doc;
  const next = mapSurfaces(rest, ({ colouredGround, ...surface }) => ({
    ...surface,
    background: groundAgain(surface.background, colouredGround),
    elements: surface.elements.map(colouredAgain),
  }));
  const { print } = next;
  if (!print) return next;
  const ofImages = imagesOf(next).flatMap(({ element }) => element.inks ?? []);
  const inks = [...(oneInk.inks ?? [])];
  for (const ink of [...print.inks, ...ofImages.map((hex) => ({ hex }))])
    if (!inks.some(({ hex }) => hex === ink.hex)) inks.push(ink);
  // Also those of what was taken away meanwhile.
  return releaseInks(
    normalizeInks({ ...next, print: { ...print, inks: inks.slice(0, MAX_INKS) } }),
    inks.map((ink) => ink.hex),
  );
}
