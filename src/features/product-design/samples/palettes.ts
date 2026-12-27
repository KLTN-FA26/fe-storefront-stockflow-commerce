import type { Hex } from "../engine/document/schema";

/**
 * What a colour does in a sample: A the strong one, B the deep one words are set in, C the light one, D a second deep
 * one. The drawings name roles, not colours, so one choice of colours dresses every sample.
 */
export type Role = "A" | "B" | "C" | "D";
export type Palette = Readonly<Record<Role, Hex>>;

/** `PAPER`: the stock left bare, or white ink where the stock is not white. */
export type Ink = Role | "PAPER";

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

export const inkIn = (palette: Palette, ink: Ink): Hex => (ink === "PAPER" ? WHITE : palette[ink]);

export const coloursOf = (inks: readonly Ink[], palette: Palette): Hex[] =>
  inks.map((ink) => inkIn(palette, ink));

/** `colours` where the first one covers everything: with few of them what lies on it must not take the same one. */
export const onGround = ([ground = WHITE, ...rest]: readonly Hex[]): Hex[] => [
  ground,
  ...rest.map((hex) => (hex === ground ? WHITE : hex)),
];
