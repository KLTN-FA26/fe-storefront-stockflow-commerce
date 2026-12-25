import { countColours, hexReadsWhite, isWhiteInk, type ColourRules } from "./inks";
import { PRINT_SWATCHES } from "./palette";
import type { Hex, Ink, PrintBlock } from "./schema";

// Which colours a library drawing takes when it is put on a design (docs 12 §4.13): those the design already prints
// first, so that adding a drawing does not add plates. One pure function for the thumbnail and for the click, so the
// customer gets what they saw.

export type ColourContext = {
  /** The print block as it would be saved, without the inks of what is being replaced; absent before a choice. */
  print?: PrintBlock | undefined;
  /** The chosen print option; absent when none is chosen or offered: no limit then. */
  rules?: ColourRules | undefined;
  whiteStock: boolean;
  /** A visible image is a photo: a process method then prints four colours whatever the inks. */
  continuousImage: boolean;
  /** The colour the drawing lies on, where the open face has a plain one. */
  ground: Hex[];
  /** The open face has a pattern: white shows on it as on a ground. */
  patterned?: boolean;
  /** The colours the design prints. */
  used: Hex[];
};

const WHITE: Hex = "#FFFFFF";
/** A new base's colour where the design offers none: a mid grey, so a dark and a light drawing both show on it. */
const NEW_BASE: Hex = "#9CA3AF";

/** The context's own arithmetic: its inks, how many colours a list of them makes, and what white costs. */
function ledger(ctx: ColourContext) {
  const { print, rules, whiteStock, continuousImage } = ctx;
  const listed: Ink[] = print?.inks ?? ctx.used.map((hex) => ({ hex }));
  const count = (inks: Ink[]) =>
    print && rules
      ? countColours({ ...print, inks }, rules, whiteStock, continuousImage).colours
      : 0;
  const isWhite = (hex: Hex) => {
    const ink = listed.find((candidate) => candidate.hex === hex);
    return ink ? isWhiteInk(ink) : hexReadsWhite(hex);
  };
  // The BE refuses white ink on a stock that is not white when the method has none (`WHITE_NOT_AVAILABLE`).
  const printsWhite = whiteStock || (rules?.whiteInk ?? true);
  const freeWhite = whiteStock || (printsWhite && !(rules?.whiteCounts ?? false));
  const limit = print && rules ? rules.maxColours : Infinity;
  return { listed, count, isWhite, printsWhite, freeWhite, limit };
}

/**
 * Whether a drawing of these colours can be printed by the chosen method with what the design already has of underbase
 * and photos (not of colours: those it can take over).
 */
export function fitsLimit(own: readonly Hex[], ctx: ColourContext): boolean {
  const { count, limit } = ledger(ctx);
  return count(own.map((hex) => ({ hex }))) <= limit;
}

/**
 * The colour of each slot of a drawing drawn in `own`, no two alike. With the design within its limit the result is
 * too, and over it no colour is added (tried on every small case, see the test). `null` when the colours run out.
 */
export function assignColours(own: readonly Hex[], ctx: ColourContext): Hex[] | null {
  const { listed, count, isWhite, printsWhite, freeWhite, limit } = ledger(ctx);
  const { ground } = ctx;
  const cap = Math.max(limit, count(listed));
  const have = [...listed];
  const out: (Hex | undefined)[] = own.map(() => undefined);
  const taken = (hex: Hex) => out.includes(hex);
  const has = (hex: Hex) => have.some((ink) => ink.hex === hex);
  const allowed = (hex: Hex) => printsWhite || !isWhite(hex);
  const fits = (hex: Hex) => allowed(hex) && (has(hex) || count([...have, { hex }]) <= cap);
  const give = (slot: number, hex: Hex | undefined) => {
    if (hex === undefined) return;
    out[slot] = hex;
    if (!has(hex)) have.push({ hex });
  };
  /** Runs `choose` for every slot still without a colour, in order. */
  const each = (choose: (hex: Hex) => Hex | undefined) =>
    own.forEach((hex, slot) => {
      if (out[slot] === undefined) give(slot, choose(hex));
    });

  // 1. White stays white where it costs nothing.
  each((hex) => (isWhite(hex) && freeWhite && !taken(hex) ? hex : undefined));
  // 2. Its own colour, where the design prints it and it is not the ground.
  const printed = listed
    .map((ink) => ink.hex)
    .filter((hex) => !ground.includes(hex) && allowed(hex));
  each((hex) => (printed.includes(hex) && !taken(hex) ? hex : undefined));
  // 3. The design's other colours, in the order of its list; white is easily lost on the stock.
  each(() => printed.find((hex) => !isWhite(hex) && !taken(hex)));
  // 4. Its own colour, while the method takes one more.
  each((hex) => (!ground.includes(hex) && !taken(hex) && fits(hex) ? hex : undefined));
  // 5. What is left: a free white, the ground's colour, a white of the design, another colour that still fits.
  const last = [
    ...(freeWhite ? [WHITE] : []),
    ...ground,
    ...listed.map((ink) => ink.hex).filter((hex) => isWhite(hex) && allowed(hex)),
  ];
  each(
    () =>
      last.find((hex) => !taken(hex)) ??
      [...own, ...PRINT_SWATCHES].find((hex) => !taken(hex) && fits(hex)),
  );
  const colours = out.filter((hex) => hex !== undefined);
  return colours.length === own.length ? colours : null;
}

/**
 * The colour a new base starts with, or `null` when none is left: one the design prints that is neither the drawing's
 * (`avoid`) nor the ground's, else a new one the method still takes, else white. White comes before a new colour only
 * where it shows: on a ground or a pattern, or on a stock that is not white.
 */
export function freeColour(ctx: ColourContext, avoid: readonly Hex[]): Hex | null {
  const { listed, count, isWhite, printsWhite, freeWhite, limit } = ledger(ctx);
  const open = (hex: Hex) => !avoid.includes(hex) && !ctx.ground.includes(hex);
  const cap = Math.max(limit, count(listed));
  const printed = listed.map((ink) => ink.hex).filter(open);
  const white = freeWhite && open(WHITE) ? WHITE : undefined;
  const seen = ctx.ground.length > 0 || ctx.patterned === true || !ctx.whiteStock;
  return (
    printed.find((hex) => !isWhite(hex)) ??
    (seen ? white : undefined) ??
    [NEW_BASE, ...PRINT_SWATCHES].find(
      (hex) => open(hex) && (printsWhite || !isWhite(hex)) && count([...listed, { hex }]) <= cap,
    ) ??
    printed.find((hex) => printsWhite && isWhite(hex)) ??
    white ??
    null
  );
}
