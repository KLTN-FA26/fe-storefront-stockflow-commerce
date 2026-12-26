import type { Hex } from "../engine/document/schema";
import type { ArtId } from "./art";

/**
 * What a colour does in a sample: A the strong one, B the deep one words are set in, C the light one, D a second deep
 * one. The drawings name roles, not colours, so one choice of colours dresses every sample.
 */
export type Role = "A" | "B" | "C" | "D";
export type Palette = Readonly<Record<Role, Hex>>;

/** `paper`: the stock left bare, or white ink where the stock is not white. */
export type Ink = Role | "paper";

const WHITE: Hex = "#FFFFFF";
/** The ink samples start in on a dark stock: colours sink into brown paper, one dark ink stands out. */
const DARK_INK: Hex = "#2A1D16";

/** "Bộ màu": `own` is each sample's own colours, `one` its deep one alone. */
export const PALETTES = [
  { id: "own", name: "Màu gốc", colours: null },
  {
    id: "clay",
    name: "Đất nung",
    colours: { A: "#B5522F", B: "#5A2E1F", C: "#E3A66B", D: "#7C7A4B" },
  },
  {
    id: "garden",
    name: "Xanh lá",
    colours: { A: "#5E8C3A", B: "#1F5B49", C: "#C9B458", D: "#2F7F79" },
  },
  { id: "sea", name: "Biển", colours: { A: "#2F6FA3", B: "#1E3557", C: "#7FB6C9", D: "#E08A4F" } },
  {
    id: "dusk",
    name: "Hoàng hôn",
    colours: { A: "#D9532C", B: "#6B2346", C: "#F0A23B", D: "#B8324F" },
  },
  { id: "one", name: "Một màu", colours: null },
] as const satisfies readonly { id: string; name: string; colours: Palette | null }[];

export type PaletteId = (typeof PALETTES)[number]["id"];

export const isPaletteId = (id: string): id is PaletteId => PALETTES.some((p) => p.id === id);

const inOne = (ink: Hex): Palette => ({ A: ink, B: ink, C: ink, D: ink });

/** The colours `id` gives a sample whose own are `own`. */
export function paletteOf(id: PaletteId, own: Palette, darkStock: boolean): Palette {
  const chosen = PALETTES.find((palette) => palette.id === id)?.colours;
  if (chosen) return chosen;
  if (darkStock) return inOne(DARK_INK);
  return id === "one" ? inOne(own.B) : own;
}

/**
 * The same sample with ever fewer colours, for a print method that has no room for them all: the second deep one goes
 * first, then the light one; last everything is the deep one, which its words are read in.
 */
export const narrowed = (p: Palette): [Palette, ...Palette[]] => [
  p,
  { ...p, D: p.B },
  { A: p.A, B: p.B, C: p.A, D: p.B },
  inOne(p.B),
];

const FOUR: readonly Ink[] = ["A", "B", "C", "D"];
const COFFEE: readonly Ink[] = ["B", "D", "A", "C"];
const TWO_WORDS: readonly Ink[] = ["B", "A"];
const THREE_WORDS: readonly Ink[] = ["B", "D", "A"];
const LABEL: readonly Ink[] = ["paper", "B"];

/** What each slot of a drawing is. */
export const SLOT_INKS: Readonly<Record<ArtId, readonly Ink[]>> = {
  "cut-paper": FOUR,
  wildflowers: FOUR,
  dishes: FOUR,
  coffee: COFFEE,
  "new-year": FOUR,
  "new-year-red": ["A", "paper", "C"],
  blocks: FOUR,
  contours: ["A", "B"],
  waves: ["A", "D", "C", "B"],
  "word-wall": FOUR,
  "wreath-flowers": FOUR,
  "wreath-leaves": ["B"],
  "wreath-coffee": COFFEE,
  "wreath-dishes": FOUR,
  "wreath-new-year": FOUR,
  meadow: FOUR,
  "meadow-narrow": FOUR,
  "meadow-wide": FOUR,
  "block-band": FOUR,
  "frame-coffee": COFFEE,
  "frame-flowers": FOUR,
  "frame-flowers-wide": FOUR,
  "frame-cut-paper": FOUR,
  "frame-cut-paper-wide": FOUR,
  "frame-dishes-wide": FOUR,
  "frame-flowers-long": FOUR,
  "frame-cut-paper-long": FOUR,
  "frame-dishes-long": FOUR,
  "frame-flowers-low": FOUR,
  "frame-cut-paper-low": FOUR,
  "frame-dishes-low": FOUR,
  "label-round": LABEL,
  "label-oval": LABEL,
  "label-long": LABEL,
  plaque: LABEL,
  "plaque-long": LABEL,
  "say-drink-cool": TWO_WORDS,
  "say-so-tasty": TWO_WORDS,
  "say-saigon-coffee": THREE_WORDS,
  "say-open-to-joy": TWO_WORDS,
  "say-thank-you": THREE_WORDS,
  "say-slow-down": THREE_WORDS,
  "say-steaming": TWO_WORDS,
  "say-handmade": TWO_WORDS,
  "say-new-year": THREE_WORDS,
  "say-cake-joy": TWO_WORDS,
  "say-every-morning": ["B", "D"],
  "say-see-you": TWO_WORDS,
};

export const inkIn = (palette: Palette, ink: Ink): Hex => (ink === "paper" ? WHITE : palette[ink]);

/** The colours of the drawing `id` in `palette`, or of its slots taken as `inks`. */
export function coloursOf(id: ArtId, palette: Palette, inks = SLOT_INKS[id]): Hex[] {
  const colours = inks.map((ink) => inkIn(palette, ink));
  if (id !== "new-year-red") return colours;
  // Its first colour covers the whole tile: with few colours what lies on it must not take the same one.
  const [ground = WHITE] = colours;
  return colours.map((hex, slot) => (slot > 0 && hex === ground ? WHITE : hex));
}
