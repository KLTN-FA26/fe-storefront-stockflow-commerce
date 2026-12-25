import type { Tone } from "@/constants/tones";

/**
 * What an order's goods look like while no picture of their design has come: our own photograph of the bare product,
 * told from its name. Never a made-up print: an unprinted cup says by itself that the design is still to be seen.
 */
export interface GoodsLook {
  picture: string;
  /** The ground it stands on, as on the public page of the products; no two of them alike, for goods side by side. */
  tone: Tone;
  /** Where the thing begins and ends on its photograph, in shares of the height, and the photograph's proportions. */
  top: number;
  foot: number;
  ratio: number;
  /** The thing's own width, in shares of its own height. */
  wide: number;
}

const PHOTO = 4 / 5;
const LOOKS = {
  whiteCup: {
    picture: "/landing/A1-1.webp",
    tone: "kraft",
    top: 0.212,
    foot: 0.905,
    ratio: PHOTO,
    wide: 0.72,
  },
  kraftCup: {
    picture: "/landing/A1-2.webp",
    tone: "paper",
    top: 0.206,
    foot: 0.893,
    ratio: PHOTO,
    wide: 0.71,
  },
  clearCup: {
    picture: "/landing/A1-3.webp",
    tone: "indigo",
    top: 0.223,
    foot: 0.88,
    ratio: PHOTO,
    wide: 0.76,
  },
  milkyCup: {
    picture: "/landing/A1-4.webp",
    tone: "clear",
    top: 0.199,
    foot: 0.895,
    ratio: PHOTO,
    wide: 0.67,
  },
  kraftBag: {
    picture: "/landing/A1-5.webp",
    tone: "pale",
    top: 0.067,
    foot: 0.922,
    ratio: PHOTO,
    wide: 0.68,
  },
  whiteBag: {
    picture: "/landing/A1-6.webp",
    tone: "ochre",
    top: 0.093,
    foot: 0.919,
    ratio: PHOTO,
    wide: 0.67,
  },
  /** Lids, boxes and whatever else has no photograph of its own comes in a carton. */
  carton: {
    picture: "/print/process-carton.webp",
    tone: "clear",
    top: 0.146,
    foot: 0.897,
    ratio: 1500 / 1138,
    wide: 1.33,
  },
} as const satisfies Record<string, GoodsLook>;

export type GoodsKind = keyof typeof LOOKS;

const has = (text: string, ...words: readonly string[]) =>
  words.some((word) => new RegExp(`(^|[^\\p{L}])${word}(?![\\p{L}])`, "u").test(text));

const cupFirst = (text: string) => /^\s*(ly|cốc|tô|cup)(?![\p{L}])/u.test(text);

/** The kind of goods a name (or a SKU code) speaks of. The bag comes first: "túi kraft" is no kraft cup. */
export function goodsKind(...said: readonly (string | null | undefined)[]): GoodsKind {
  const text = said.filter(Boolean).join(" ").normalize("NFC").toLowerCase();
  if (has(text, "túi", "bag", "tui")) return has(text, "trắng", "white") ? "whiteBag" : "kraftBag";
  // A cup sold with its lid is still a cup, and a lid for cups is not one: the first of the two named decides.
  if (has(text, "hộp", "nắp", "khay", "hop", "nap", "box", "lid") && !cupFirst(text))
    return "carton";
  if (has(text, "pet")) return "clearCup";
  if (has(text, "pp")) return "milkyCup";
  if (has(text, "nhựa")) return "clearCup";
  if (has(text, "kraft") && has(text, "ly", "cốc", "tô", "cup")) return "kraftCup";
  if (has(text, "ly", "cốc", "tô", "cup")) return "whiteCup";
  return "carton";
}

export const goodsLook = (...said: readonly (string | null | undefined)[]): GoodsLook =>
  LOOKS[goodsKind(...said)];
