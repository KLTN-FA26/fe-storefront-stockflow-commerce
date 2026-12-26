import { colourUnder, slotsBelow } from "./ink-under";
import { hexReadsWhite, inksOfElement } from "./inks";
import { relativeLuminance } from "./luminance";
import { fullColourPatch, inkOf, oneInkPatch } from "./one-ink";
import type {
  Background,
  Coloured,
  DesignElement,
  DesignLibrary,
  DrawingElement,
  Hex,
  ImageElement,
  LibraryDrawing,
  OneInkSetting,
  ShapeElement,
  TextElement,
} from "./schema";

// One element of a design in one ink (`one-ink-design.ts`): every colour of it is the ink or, where that would be lost
// on what it lies on, the bare white stock.

/** Bare stock, where that is white: the server counts no ink for it there. */
export const BARE: Hex = "#FFFFFF";
/** A colour darker than this (luminance) is one to print a design in; a lighter one is hard to read on white. */
const DARK = 0.3;

export type InkPlan = {
  color: Hex;
  whiteStock: boolean;
  /** How an image starts in one ink, printed in `color`. */
  settingOf: (el: ImageElement, color: Hex) => OneInkSetting;
};
/** The ink and the stock it goes on: all that a drawing or a text needs to know. */
type OnStock = Pick<InkPlan, "color" | "whiteStock">;
/** What an element lies on (`colourUnder`), and the drawings of the design. */
export type Under = { under: Hex | null; plain: boolean; library: DesignLibrary };

export const isDarkInk = (hex: Hex) => relativeLuminance(hex) < DARK;
const isDarker = (a: Hex, b: Hex) => relativeLuminance(a) < relativeLuminance(b);

/** What `el` lies on among `below` it and the ground of its face. */
export const underOf = (
  el: DesignElement,
  below: readonly DesignElement[],
  library: DesignLibrary,
  ground: Background,
): Under => ({ ...colourUnder(el.placement, below, library, ground), library });

/** Whether a design in one ink prints `hex` as it is. */
export const prints = (hex: Hex, { color, whiteStock }: OnStock) =>
  hex === color || (whiteStock && hexReadsWhite(hex));

/** What shows on `under`: the ink, or the bare stock left in it. */
const showingOn = (under: Hex | null, { color, whiteStock }: OnStock): Hex =>
  whiteStock && under === color ? BARE : color;

/** The colours an element prints: an image's one ink among them. */
const printed = (el: DesignElement): Hex[] =>
  el.type === "image" && el.oneInk ? [el.oneInk.color] : inksOfElement(el);

/** Whether the element prints nothing but what the plan allows. */
export const inInk = (el: DesignElement, plan: OnStock) =>
  el.type === "image"
    ? el.oneInk !== undefined && prints(el.oneInk.color, plan)
    : printed(el).every((hex) => prints(hex, plan));

/** The colours of a library drawing on `under`: a slot that lies on an inked one is left bare in it. */
export function drawingInInk(art: LibraryDrawing, under: Hex | null, plan: OnStock): Hex[] {
  const below = slotsBelow(art);
  if (!plan.whiteStock) return below.map(() => plan.color);
  const known = new Map<number, Hex>();
  const colourOf = (slot: number): Hex => {
    const kept = known.get(slot);
    if (kept) return kept;
    // Two that lie on each other in turn: the one asked for first counts as the lower.
    known.set(slot, showingOn(under, plan));
    const on = below[slot] ?? null;
    const colour = showingOn(on === null ? under : colourOf(on), plan);
    known.set(slot, colour);
    return colour;
  };
  return below.map((_, slot) => colourOf(slot));
}

function slotsInInk(el: ShapeElement, on: Under, plan: OnStock): Hex[] {
  const art = on.library[el.drawing];
  if (!art) return el.colors.map(() => plan.color);
  // A white label on a pattern or on a photo is there to keep that away from the words: it stays the bare paper.
  const isLabel = !on.plain && on.under === null && lowest(el, on).every(hexReadsWhite);
  return drawingInInk(art, isLabel ? plan.color : on.under, plan);
}

/**
 * The shape on `base`, or on none, in the ink: the drawing shows on it. A dark stock has no bare white to show it
 * in.
 */
function shapeOnBase(
  el: ShapeElement,
  base: ShapeElement["base"],
  on: Under,
  plan: OnStock,
): Partial<ShapeElement> {
  if (!base || !plan.whiteStock) return { base: undefined, colors: slotsInInk(el, on, plan) };
  return { base, colors: slotsInInk(el, { ...on, under: base.color }, plan) };
}

function shapeInInk(el: ShapeElement, on: Under, plan: OnStock): Partial<ShapeElement> {
  const { base } = el;
  // A light base under a dark drawing is there to part it from the ground: it stays the bare one of the two.
  const color = base && isDarker(el.colors[0] ?? BARE, base.color) ? BARE : plan.color;
  return shapeOnBase(el, base && { ...base, color }, on, plan);
}

function textInInk(el: TextElement, { under }: Under, plan: OnStock): Partial<TextElement> {
  const { outline } = el;
  if (!outline) return { color: showingOn(under, plan) };
  // An outline in the letters' own ink only makes them fat.
  if (!plan.whiteStock) return { color: plan.color, outline: undefined };
  const [color, line] = isDarker(outline.color, el.color) ? [BARE, plan.color] : [plan.color, BARE];
  return { color, outline: { ...outline, color: line } };
}

function strokesInInk(
  el: DrawingElement,
  { under }: Under,
  plan: OnStock,
): Partial<DrawingElement> {
  const color = showingOn(under, plan);
  return {
    strokes: el.strokes.map((stroke) =>
      stroke.mode === "erase" || (color !== BARE && prints(stroke.color, plan))
        ? stroke
        : { ...stroke, color },
    ),
  };
}

function patchInInk(el: DesignElement, on: Under, plan: InkPlan): Partial<DesignElement> {
  switch (el.type) {
    case "text":
      return textInInk(el, on, plan);
    case "drawing":
      return strokesInInk(el, on, plan);
    case "shape":
      return shapeInInk(el, on, plan);
    case "image": {
      const color = showingOn(on.under, plan);
      return oneInkPatch(el, el.oneInk ? inkOf(el.oneInk, color) : plan.settingOf(el, color));
    }
  }
}

/** The colours `el` has now, for its way back. A part in the ink already keeps the colour it had before that. */
function colouredOf(el: DesignElement, plan: OnStock): Coloured {
  const { coloured: was = {} } = el;
  const own = (hex: Hex, kept: Hex | undefined) => (kept && prints(hex, plan) ? kept : hex);
  switch (el.type) {
    case "text": {
      const color = own(el.color, was.color);
      const { outline } = el;
      if (!outline) return { ...was, color };
      return plan.whiteStock
        ? { color, outline: own(outline.color, was.outline) }
        : { color, gone: { outline } };
    }
    case "drawing":
      return { strokes: el.strokes.map(({ color }, i) => own(color, was.strokes?.[i])) };
    case "shape": {
      const colors = el.colors.map((hex, i) => own(hex, was.colors?.[i]));
      const { base } = el;
      if (!base) return { ...was, colors };
      return plan.whiteStock
        ? { colors, base: own(base.color, was.base) }
        : { colors, gone: { ...was.gone, base } };
    }
    case "image": {
      if (!el.oneInk) return { tone: el.tone, inks: el.inks };
      // Put in one ink with the design: what it was before that is known.
      if (el.coloured) return el.coloured;
      const { amount, inverse, photo, color } = el.oneInk;
      return { oneInk: { amount, inverse, photo, color } };
    }
  }
}

const merged = (el: DesignElement, patch: Partial<DesignElement>) =>
  ({ ...el, ...patch }) as DesignElement;

/**
 * `el` with the colours it has now kept on it: what is in the ink by chance goes back to that colour, whatever the
 * ink is by then.
 */
export const remembered = (el: DesignElement, plan: OnStock): DesignElement =>
  merged(el, { coloured: colouredOf(el, plan) });

/** `el` out of sight until the design is in its many colours again. */
export const putAside = (el: DesignElement): DesignElement =>
  merged(el, {
    hidden: true,
    coloured: { ...el.coloured, gone: { ...el.coloured?.gone, shown: true } },
  });

/** `el` in the ink, and the colours it had kept on it. */
const elementInInk = (el: DesignElement, on: Under, plan: InkPlan): DesignElement =>
  merged(remembered(el, plan), patchInInk(el, on, plan));

/** A text of the library as it is on a design in one ink, on `ground` (`undefined`: the bare stock). */
export const letteringInInk = (el: TextElement, ground: Hex | undefined, plan: OnStock) => ({
  ...el,
  ...textInInk(el, { under: ground ?? null, plain: true, library: {} }, plan),
});

/** `el` with every colour it prints put through `to`. */
export function recoloured(el: DesignElement, to: (hex: Hex) => Hex): DesignElement {
  switch (el.type) {
    case "text":
      return merged(el, {
        color: to(el.color),
        ...(el.outline ? { outline: { ...el.outline, color: to(el.outline.color) } } : {}),
      });
    case "drawing":
      return { ...el, strokes: el.strokes.map((s) => ({ ...s, color: to(s.color) })) };
    case "shape":
      return merged(el, {
        colors: el.colors.map(to),
        ...(el.base ? { base: { ...el.base, color: to(el.base.color) } } : {}),
      });
    case "image":
      return el.oneInk ? { ...el, oneInk: inkOf(el.oneInk, to(el.oneInk.color)) } : el;
  }
}

/**
 * What happened to an element since it was last looked at: it came into the design, what it lies on changed, or
 * neither; then its colours are what the customer wants them to be.
 */
export type Since = "came" | "moved" | "same";

/** The colours that lie right on what is below `el`: of a drawing with parts on other parts, the lowest ones'. */
function lowest(el: DesignElement, { library }: Under): Hex[] {
  const art = el.type === "shape" && !el.base ? library[el.drawing] : undefined;
  if (el.type !== "shape" || !art) return printed(el);
  const below = slotsBelow(art);
  return el.colors.filter((_, slot) => below[slot] === null);
}

/** Whether `colours` cannot be told from what they lie on: ink on ink, or bare on bare. */
function areLost(colours: readonly Hex[], { under, plain }: Under): boolean {
  if (!plain || colours.length === 0) return false;
  const bare = under === null || hexReadsWhite(under);
  return colours.every((hex) => (bare ? hexReadsWhite(hex) : hex === under));
}

/**
 * `el` in the ink, and so that it shows: ink and bare change places in one that came or moved to where it would be
 * lost, and in a drawing on a base of its own colour. The same element when that is so already.
 */
export function shownInInk(
  el: DesignElement,
  on: Under,
  since: Since,
  plan: InkPlan,
): DesignElement {
  const inked = inInk(el, plan) ? el : elementInInk(el, on, plan);
  if (!plan.whiteStock) return inked;
  if (inked.type === "shape") {
    const { base, colors } = inked;
    if (base && colors.every((hex) => hex === base.color))
      return merged(inked, shapeOnBase(inked, base, on, plan));
  }
  const lost =
    (since === "moved" && areLost(lowest(inked, on), on)) ||
    (since === "came" && areLost(printed(inked), on));
  return lost ? recoloured(inked, (hex) => (hex === plan.color ? BARE : plan.color)) : inked;
}

/**
 * `el` in the colours it had. One that came while the design was in one ink keeps that ink, an image its own
 * colours.
 */
export function colouredAgain(el: DesignElement): DesignElement {
  const { coloured: was, ...now } = el;
  switch (now.type) {
    case "text": {
      const outline = was?.gone?.outline ?? now.outline;
      const color = was?.outline ?? outline?.color;
      return {
        ...now,
        color: was?.color ?? now.color,
        ...(outline && color ? { outline: { ...outline, color } } : {}),
      };
    }
    case "drawing":
      return {
        ...now,
        strokes: now.strokes.map((stroke, i) => ({
          ...stroke,
          color: was?.strokes?.[i] ?? stroke.color,
        })),
      };
    case "shape": {
      const base = was?.gone?.base ?? now.base;
      const color = was?.base ?? base?.color;
      return {
        ...now,
        hidden: now.hidden && !was?.gone?.shown,
        colors: was?.colors ?? now.colors,
        ...(base && color ? { base: { ...base, color } } : {}),
      };
    }
    case "image":
      return was?.oneInk && now.oneInk
        ? { ...now, oneInk: { ...now.oneInk, ...was.oneInk } }
        : { ...now, ...fullColourPatch(now), ...(was && { tone: was.tone, inks: was.inks }) };
  }
}
