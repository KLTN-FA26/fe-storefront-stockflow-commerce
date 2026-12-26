import type { ArtId } from "./art";
import { banded, labelled, PLAQUES, ringed, standing, worded, type Look } from "./looks";
import type { Ink, Palette } from "./palettes";
import { FACES, type Typeface } from "./typefaces";

/** A finished design the customer puts their own name on. */
export type Sample = {
  id: string;
  name: string;
  look: Look;
  /** Its own colours ("Màu gốc"). */
  colours: Palette;
  face: Typeface;
  /** What it says besides the name: a word group drawn by hand. */
  say?: ArtId;
  /** The inks of the name and of the small line; the deep one when not said. */
  inks?: { name: Ink; line: Ink };
};

const CUT_PAPER: Palette = { A: "#C8472F", B: "#27406B", C: "#E7A33A", D: "#1F5B49" };
const BLUE_WARE: Palette = { A: "#3E74B0", B: "#1D3F72", C: "#8FB4D9", D: "#1D3F72" };
const FLOWERS: Palette = { A: "#C8472F", B: "#1F5B49", C: "#E7A33A", D: "#3F5E96" };
const EVENING: Palette = { A: "#D9532C", B: "#6B2346", C: "#F0A23B", D: "#B8324F" };
const DISHES: Palette = { A: "#C8472F", B: "#1F5B49", C: "#E7A33A", D: "#8A4B2A" };
const COFFEE: Palette = { A: "#C07A33", B: "#4A2A1C", C: "#D9A04A", D: "#2F6B57" };
const ROAST: Palette = { A: "#A26B3F", B: "#4A2A1C", C: "#D2AC83", D: "#7A4E32" };
const WAVES: Palette = { A: "#C8472F", B: "#1F5B49", C: "#EFB64E", D: "#E7853A" };
const SEA: Palette = { A: "#2F6FA3", B: "#1E3557", C: "#A9D0DC", D: "#5FA3C0" };
const CONTOURS: Palette = { A: "#5E8C74", B: "#1F5B49", C: "#A9C3A6", D: "#2A1D16" };
const SAND: Palette = { A: "#D08A5B", B: "#8A4426", C: "#EAC9A8", D: "#2A1D16" };
const NEW_YEAR: Palette = { A: "#C62828", B: "#2F6B3F", C: "#F0AE2E", D: "#B9653A" };
const LUCKY_RED: Palette = { A: "#B4231F", B: "#7A1512", C: "#F1B84A", D: "#5A2E1F" };
const BRICK: Palette = { A: "#B4371F", B: "#B4371F", C: "#B4371F", D: "#B4371F" };

const cutPaper = labelled({
  ground: "cut-paper",
  frames: [
    "frame-cut-paper",
    "frame-cut-paper-wide",
    "frame-cut-paper-long",
    "frame-cut-paper-low",
  ],
});
const flowers = labelled({
  ground: "wildflowers",
  frames: ["frame-flowers", "frame-flowers-wide", "frame-flowers-long", "frame-flowers-low"],
});
const coffee = labelled({ ground: "coffee", frames: ["frame-coffee"] });
const dishes = labelled({
  ground: "dishes",
  frames: ["frame-dishes-wide", "frame-dishes-long", "frame-dishes-low"],
});
const waves = labelled({ ground: "waves" });
const contours = labelled({ ground: "contours" });
const newYear = labelled({ ground: "new-year", labels: PLAQUES });
/** Words and lines are left bare in the red paper, as on a lucky-money envelope. */
const luckyRed = labelled({ ground: "new-year-red", labels: PLAQUES, inks: ["A", "C"] });
const meadow = standing(["meadow", "meadow-wide", "meadow-narrow"]);

const { slab, elegant, narrow, block, bookish, friendly, sans } = FACES;

const TABLE = {
  "cut-paper": { name: "Cắt giấy", look: cutPaper, colours: CUT_PAPER, face: slab },
  "blue-ware": { name: "Men lam", look: cutPaper, colours: BLUE_WARE, face: slab },
  wildflowers: { name: "Hoa dại", look: flowers, colours: FLOWERS, face: elegant },
  "evening-flowers": { name: "Hoa chiều", look: flowers, colours: EVENING, face: elegant },
  coffee: { name: "Cà phê phin", look: coffee, colours: ROAST, face: narrow },
  dishes: { name: "Món ngon", look: dishes, colours: DISHES, face: slab },
  waves: { name: "Sóng biển", look: waves, colours: SEA, face: block },
  contours: { name: "Vân đất", look: contours, colours: SAND, face: elegant },
  "lucky-red": {
    name: "Tết đỏ",
    look: luckyRed,
    colours: LUCKY_RED,
    face: elegant,
    inks: { name: "paper", line: "C" },
  },
  meadow: { name: "Đồng hoa", look: meadow, colours: FLOWERS, face: elegant },
  blocks: {
    name: "Khối hình",
    look: banded("block-band", "blocks"),
    colours: CUT_PAPER,
    face: block,
  },
  "word-wall": { name: "Chữ ngon", look: worded("word-wall"), colours: BRICK, face: slab },
  plain: { name: "Chỉ tên quán", look: worded(), colours: CUT_PAPER, face: block },

  "ring-flowers": {
    name: "Vòng hoa dại",
    look: ringed("wreath-flowers"),
    colours: FLOWERS,
    face: elegant,
  },
  "ring-leaves": {
    name: "Vòng lá",
    look: ringed("wreath-leaves"),
    colours: FLOWERS,
    face: bookish,
  },
  "ring-coffee": {
    name: "Vòng cà phê",
    look: ringed("wreath-coffee"),
    colours: COFFEE,
    face: narrow,
  },
  "ring-dishes": {
    name: "Vòng món ngon",
    look: ringed("wreath-dishes"),
    colours: DISHES,
    face: slab,
  },
  "ring-new-year": {
    name: "Vòng hoa Tết",
    look: ringed("wreath-new-year"),
    colours: NEW_YEAR,
    face: elegant,
  },

  "open-to-joy": {
    name: "Mở ra là vui",
    look: cutPaper,
    colours: CUT_PAPER,
    face: friendly,
    say: "say-open-to-joy",
  },
  "cake-joy": {
    name: "Có bánh có vui",
    look: flowers,
    colours: FLOWERS,
    face: friendly,
    say: "say-cake-joy",
  },
  "drink-cool": {
    name: "Uống đi cho mát",
    look: waves,
    colours: WAVES,
    face: friendly,
    say: "say-drink-cool",
  },
  "slow-down": {
    name: "Chậm lại một chút",
    look: contours,
    colours: CONTOURS,
    face: friendly,
    say: "say-slow-down",
  },
  "saigon-coffee": {
    name: "Cà phê Sài Gòn",
    look: coffee,
    colours: COFFEE,
    face: sans,
    say: "say-saigon-coffee",
  },
  "every-morning": {
    name: "Mỗi sáng một ly",
    look: worded(),
    colours: CUT_PAPER,
    face: friendly,
    say: "say-every-morning",
  },
  "so-tasty": {
    name: "Ngon hết sảy",
    look: worded("word-wall"),
    colours: BRICK,
    face: friendly,
    say: "say-so-tasty",
  },
  steaming: {
    name: "Nóng hổi",
    look: dishes,
    colours: DISHES,
    face: friendly,
    say: "say-steaming",
  },
  handmade: {
    name: "Làm bằng tay",
    look: worded("cut-paper"),
    colours: CUT_PAPER,
    face: friendly,
    say: "say-handmade",
  },
  "thank-you": {
    name: "Cảm ơn bạn nhé",
    look: meadow,
    colours: FLOWERS,
    face: friendly,
    say: "say-thank-you",
  },
  "see-you": {
    name: "Hẹn gặp lại",
    look: worded("blocks"),
    colours: CUT_PAPER,
    face: friendly,
    say: "say-see-you",
  },
  "new-year-words": {
    name: "Tết sum vầy",
    look: newYear,
    colours: NEW_YEAR,
    face: friendly,
    say: "say-new-year",
  },
} satisfies Record<string, Omit<Sample, "id">>;

export type SampleId = keyof typeof TABLE;

export const SAMPLE_IDS = Object.keys(TABLE) as SampleId[];

export const isSampleId = (id: string): id is SampleId => Object.hasOwn(TABLE, id);

export const sampleOf = (id: SampleId): Sample => ({ id, ...TABLE[id] });
