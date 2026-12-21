import type { LandingAssetId } from "./landing-assets";
import type { PrintLayout, PrintProductType, PrintShape } from "./print-facts";

/**
 * How each product type of the print configuration is pictured on the home page: its photograph, and where a print
 * layout falls on that photograph. The product types themselves, their names and which layouts each is printed in
 * come from the print-facts endpoint; `SEEDED_PRODUCT_TYPES` repeats the configuration's seed (BE
 * `V20270410000200:34-39`) only so the six things are still named when the endpoint is silent - without layouts or
 * methods, which only the endpoint knows. No size in millimetres is stated: the endpoint serves none.
 */
export const PRODUCT_PICTURES: Record<string, LandingAssetId> = {
  CUP_PAPER_WHITE: "A1-1",
  CUP_KRAFT: "A1-2",
  CUP_PET: "A1-3",
  CUP_PP: "A1-4",
  BAG_KRAFT_BROWN: "A1-5",
  BAG_KRAFT_WHITE: "A1-6",
};

export const SEEDED_PRODUCT_TYPES: readonly PrintProductType[] = [
  { code: "CUP_PAPER_WHITE", name: "Ly giấy trắng", shape: "CUP" },
  { code: "CUP_KRAFT", name: "Ly giấy kraft", shape: "CUP" },
  { code: "CUP_PET", name: "Ly nhựa PET", shape: "CUP" },
  { code: "CUP_PP", name: "Ly nhựa PP", shape: "CUP" },
  { code: "BAG_KRAFT_BROWN", name: "Túi kraft nâu", shape: "BAG" },
  { code: "BAG_KRAFT_WHITE", name: "Túi kraft trắng", shape: "BAG" },
];

export const LAYOUT_NAMES: Record<PrintLayout, string> = {
  ONE_SIDE: "Một mặt",
  TWO_SIDES: "Hai mặt",
  FULL_WRAP: "Quấn tròn",
};

/**
 * The print area of a layout drawn over the product's picture (a 100 x 125 box, the pictures' 4:5 shape) and laid
 * flat beside it (a 100 x 60 box): SVG paths. The pictures are shot to one framing (ANH-CAN-TAO.md 2.3), so one
 * outline per shape serves every product of that shape.
 */
export const PRINT_AREAS: Record<
  PrintShape,
  Record<PrintLayout, { on: string; flat: string; back: boolean }>
> = {
  CUP: {
    ONE_SIDE: {
      on: "M36 52 Q50 54.5 64 52 L62.6 86 Q50 88.4 37.4 86 Z",
      flat: "M30 8 H70 V52 H30 Z",
      back: false,
    },
    TWO_SIDES: {
      on: "M36 52 Q50 54.5 64 52 L62.6 86 Q50 88.4 37.4 86 Z",
      flat: "M8 8 H44 V52 H8 Z M56 8 H92 V52 H56 Z",
      back: true,
    },
    FULL_WRAP: {
      on: "M23.2 44 Q50 48.6 76.8 44 L72.2 100 Q50 104 27.8 100 Z",
      flat: "M4 14 Q50 -2 96 14 L86 56 Q50 44 14 56 Z",
      back: false,
    },
  },
  BAG: {
    ONE_SIDE: { on: "M30 52 H70 V96 H30 Z", flat: "M28 6 H72 V54 H28 Z", back: false },
    TWO_SIDES: {
      on: "M30 52 H70 V96 H30 Z",
      flat: "M6 6 H44 V54 H6 Z M56 6 H94 V54 H56 Z",
      back: true,
    },
    FULL_WRAP: {
      on: "M19 40 H81 V112 H19 Z",
      flat: "M2 6 H34 V54 H2 Z M34 6 H48 V54 H34 Z M48 6 H80 V54 H48 Z M80 6 H98 V54 H80 Z",
      back: false,
    },
  },
};

/**
 * The configuration's seed of which method prints which product type in which layout (BE `V20270410000200:65-81`,
 * the approved script's section 4), shown only while the endpoint is silent.
 */
const PAPER_CUP_SEED = [
  { layout: "ONE_SIDE", methods: ["In lụa"] },
  { layout: "FULL_WRAP", methods: ["In offset", "In flexo"] },
] as const;
const PLASTIC_CUP_SEED = [
  { layout: "ONE_SIDE", methods: ["In lụa"] },
  { layout: "TWO_SIDES", methods: ["In lụa", "In offset khô"] },
  { layout: "FULL_WRAP", methods: ["In lụa", "In offset khô"] },
] as const;
const BAG_SEED = [
  { layout: "ONE_SIDE", methods: ["In lụa", "In offset", "In flexo"] },
  { layout: "TWO_SIDES", methods: ["In lụa", "In offset", "In flexo"] },
  { layout: "FULL_WRAP", methods: ["In offset", "In flexo"] },
] as const;

export const SEEDED_LAYOUTS: Record<
  string,
  readonly { layout: PrintLayout; methods: readonly string[] }[]
> = {
  CUP_PAPER_WHITE: PAPER_CUP_SEED,
  CUP_KRAFT: PAPER_CUP_SEED,
  CUP_PET: PLASTIC_CUP_SEED,
  CUP_PP: PLASTIC_CUP_SEED,
  BAG_KRAFT_BROWN: BAG_SEED,
  BAG_KRAFT_WHITE: BAG_SEED,
};
