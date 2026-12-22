import type { LandingAssetId } from "./landing-assets";
import type {
  LayoutMethod,
  PrintAreaFact,
  PrintLayout,
  PrintProductType,
  PrintShape,
} from "./print-facts";

/**
 * How each product type of the print configuration is pictured on the home page: its photograph, and where the
 * printable surface lies on that photograph. The product types themselves, their names, the layouts each is printed
 * in, the methods and every size in millimetres come from the print-facts endpoint; the `SEEDED_*` lists repeat the
 * configuration's seed (BE `V20270410000200:34-39`, `:65-81`) only so the six things are still named when the
 * endpoint is silent - without sizes, which only the endpoint knows.
 */

/** A cup's printable wall on its photograph, in shares of the picture: the band's top and bottom edges. */
interface CupWall {
  top: number;
  bottom: number;
  leftTop: number;
  rightTop: number;
  leftBottom: number;
  rightBottom: number;
}

/** A bag's front panel on its photograph, in shares of the picture. */
interface BagPanel {
  left: number;
  right: number;
  top: number;
  bottom: number;
}

export type ProductLook = {
  picture: LandingAssetId;
  /** Paper takes the ink into itself; on plastic the ink lies on the wall as a film. */
  surface: "paper" | "plastic";
  /** The bare material's colour, laid flat; `clear` for plastic one sees through. */
  stock: string;
  /** Where it touches the ground on its photograph: how far down, and from where to where across. */
  foot: number;
  base: readonly [number, number];
  /** The top of it on the photograph, and its height in centimetres, for its size beside the others. */
  top: number;
  tall: number;
} & ({ shape: "CUP"; wall: CupWall } | { shape: "BAG"; panel: BagPanel });

/** Measured on the supplied photographs (the opaque outline of each, row by row). */
export const PRODUCT_LOOKS: Record<string, ProductLook> = {
  CUP_PAPER_WHITE: {
    picture: "A1-1",
    stock: "#e9e5dc",
    surface: "paper",
    foot: 0.905,
    base: [0.287, 0.696],
    top: 0.212,
    tall: 11,
    shape: "CUP",
    wall: {
      top: 0.264,
      bottom: 0.86,
      leftTop: 0.1985,
      rightTop: 0.7907,
      leftBottom: 0.2855,
      rightBottom: 0.697,
    },
  },
  CUP_KRAFT: {
    picture: "A1-2",
    stock: "#bd8d5e",
    surface: "paper",
    foot: 0.893,
    base: [0.286, 0.702],
    top: 0.206,
    tall: 11,
    shape: "CUP",
    wall: {
      top: 0.262,
      bottom: 0.85,
      leftTop: 0.2084,
      rightTop: 0.7853,
      leftBottom: 0.2838,
      rightBottom: 0.7037,
    },
  },
  CUP_PET: {
    picture: "A1-3",
    stock: "clear",
    surface: "plastic",
    foot: 0.88,
    base: [0.33, 0.675],
    top: 0.223,
    tall: 12,
    shape: "CUP",
    wall: {
      top: 0.4,
      bottom: 0.82,
      leftTop: 0.2492,
      rightTop: 0.7517,
      leftBottom: 0.31,
      rightBottom: 0.6893,
    },
  },
  CUP_PP: {
    picture: "A1-4",
    stock: "clear",
    surface: "plastic",
    foot: 0.895,
    base: [0.32, 0.668],
    top: 0.199,
    tall: 13,
    shape: "CUP",
    wall: {
      top: 0.3,
      bottom: 0.78,
      leftTop: 0.2345,
      rightTop: 0.7573,
      leftBottom: 0.3045,
      rightBottom: 0.6812,
    },
  },
  BAG_KRAFT_BROWN: {
    picture: "A1-5",
    stock: "#b88a5c",
    surface: "paper",
    foot: 0.922,
    base: [0.142, 0.852],
    top: 0.067,
    tall: 20,
    shape: "BAG",
    panel: { left: 0.142, right: 0.85, top: 0.3, bottom: 0.92 },
  },
  BAG_KRAFT_WHITE: {
    picture: "A1-6",
    stock: "#e5e4e1",
    surface: "paper",
    foot: 0.919,
    base: [0.17, 0.831],
    top: 0.093,
    tall: 20,
    shape: "BAG",
    panel: { left: 0.17, right: 0.83, top: 0.3625, bottom: 0.918 },
  },
};

export const SEEDED_PRODUCT_TYPES: readonly PrintProductType[] = [
  { code: "CUP_PAPER_WHITE", name: "Ly giấy trắng", shape: "CUP", templates: [] },
  { code: "CUP_KRAFT", name: "Ly giấy kraft", shape: "CUP", templates: [] },
  { code: "CUP_PET", name: "Ly nhựa PET", shape: "CUP", templates: [] },
  { code: "CUP_PP", name: "Ly nhựa PP", shape: "CUP", templates: [] },
  { code: "BAG_KRAFT_BROWN", name: "Túi kraft nâu", shape: "BAG", templates: [] },
  { code: "BAG_KRAFT_WHITE", name: "Túi kraft trắng", shape: "BAG", templates: [] },
];

type SeededLayouts = readonly { layout: PrintLayout; methods: readonly LayoutMethod[] }[];
const named = (...names: string[]): LayoutMethod[] => names.map((name) => ({ name }));

const PAPER_CUP_SEED: SeededLayouts = [
  { layout: "ONE_SIDE", methods: named("In lụa") },
  { layout: "FULL_WRAP", methods: named("In offset", "In flexo") },
];
const PLASTIC_CUP_SEED: SeededLayouts = [
  { layout: "ONE_SIDE", methods: named("In lụa") },
  { layout: "TWO_SIDES", methods: named("In lụa", "In offset khô") },
  { layout: "FULL_WRAP", methods: named("In lụa", "In offset khô") },
];
const BAG_SEED: SeededLayouts = [
  { layout: "ONE_SIDE", methods: named("In lụa", "In offset", "In flexo") },
  { layout: "TWO_SIDES", methods: named("In lụa", "In offset", "In flexo") },
  { layout: "FULL_WRAP", methods: named("In offset", "In flexo") },
];

export const SEEDED_LAYOUTS: Record<string, SeededLayouts> = {
  CUP_PAPER_WHITE: PAPER_CUP_SEED,
  CUP_KRAFT: PAPER_CUP_SEED,
  CUP_PET: PLASTIC_CUP_SEED,
  CUP_PP: PLASTIC_CUP_SEED,
  BAG_KRAFT_BROWN: BAG_SEED,
  BAG_KRAFT_WHITE: BAG_SEED,
};

export const LAYOUT_NAMES: Record<PrintLayout, string> = {
  ONE_SIDE: "Một mặt",
  TWO_SIDES: "Hai mặt",
  FULL_WRAP: "Quấn quanh thân",
};

/** The photographs' box, 4:5, as an SVG view box; the flat sheet beside it has its own. */
export const PICTURE_BOX = { width: 100, height: 125 } as const;
export const FLAT_BOX = { width: 100, height: 60 } as const;

const n = (value: number) => Number(value.toFixed(2));

/** The print area of a layout as an SVG path over the product's photograph (in `PICTURE_BOX`). */
export function areaOnPicture(look: ProductLook, layout: PrintLayout): string {
  const { width: W, height: H } = PICTURE_BOX;
  if (look.shape === "BAG") {
    const { left, right, top, bottom } = look.panel;
    const wide = right - left;
    const tall = bottom - top;
    const inset = layout === "FULL_WRAP" ? 0.03 : 0.16;
    const x0 = (left + wide * inset) * W;
    const x1 = (right - wide * inset) * W;
    const y0 = (top + tall * (layout === "FULL_WRAP" ? 0.04 : 0.2)) * H;
    const y1 = (bottom - tall * (layout === "FULL_WRAP" ? 0.03 : 0.14)) * H;
    return `M${n(x0)} ${n(y0)}H${n(x1)}V${n(y1)}H${n(x0)}Z`;
  }
  const wall = look.wall;
  // A frame takes the middle of the wall; a wrap takes all of it. The edges sag as the wall turns to the lens.
  const across = layout === "FULL_WRAP" ? 0.97 : 0.44;
  const from = layout === "FULL_WRAP" ? 0 : 0.14;
  const to = layout === "FULL_WRAP" ? 1 : 0.86;
  const edge = (t: number) => {
    const y = wall.top + (wall.bottom - wall.top) * t;
    const left = wall.leftTop + (wall.leftBottom - wall.leftTop) * t;
    const right = wall.rightTop + (wall.rightBottom - wall.rightTop) * t;
    const centre = (left + right) / 2;
    const half = ((right - left) / 2) * across;
    return { y: y * H, left: (centre - half) * W, right: (centre + half) * W, centre: centre * W };
  };
  const a = edge(from);
  const b = edge(to);
  const sag = 2.6 * across;
  return (
    `M${n(a.left)} ${n(a.y)}Q${n(a.centre)} ${n(a.y + sag)} ${n(a.right)} ${n(a.y)}` +
    `L${n(b.right)} ${n(b.y)}Q${n(b.centre)} ${n(b.y + sag)} ${n(b.left)} ${n(b.y)}Z`
  );
}

/** One piece of the flat sheet: its outline, its bounding box, and - when the system stores it - its size. */
export interface FlatPiece {
  path: string;
  box: { x: number; y: number; width: number; height: number };
  /** Named only when the piece is one of a template's stored print areas. */
  area?: PrintAreaFact | undefined;
}

/** A coned wall unrolled: an annular sector fitted into a box of the given shape. */
function sector(x: number, y: number, width: number, aspect: number): FlatPiece {
  const half = (27 * Math.PI) / 180;
  const outer = width / (2 * Math.sin(half));
  const height = width / aspect;
  const inner = Math.max(outer * 0.4, (outer - height) / Math.cos(half));
  const cx = x + width / 2;
  const cy = y - inner * Math.cos(half);
  const at = (angle: number, radius: number) =>
    `${n(cx + radius * Math.sin(angle))} ${n(cy + radius * Math.cos(angle))}`;
  return {
    path:
      `M${at(-half, inner)}A${n(inner)} ${n(inner)} 0 0 0 ${at(half, inner)}` +
      `L${at(half, outer)}A${n(outer)} ${n(outer)} 0 0 1 ${at(-half, outer)}Z`,
    box: { x, y, width, height: cy + outer - y },
  };
}

const rect = (x: number, y: number, width: number, height: number): FlatPiece => ({
  path: `M${n(x)} ${n(y)}H${n(x + width)}V${n(y + height)}H${n(x)}Z`,
  box: { x, y, width, height },
});

/** Which stored print areas a layout uses, by the codes the system gives them. */
const AREA_CODES: Record<PrintShape, Record<PrintLayout, readonly string[]>> = {
  CUP: { ONE_SIDE: [], TWO_SIDES: [], FULL_WRAP: ["BODY"] },
  BAG: {
    ONE_SIDE: ["FRONT"],
    TWO_SIDES: ["FRONT", "BACK"],
    FULL_WRAP: ["FRONT", "RIGHT", "BACK", "LEFT"],
  },
};

/**
 * The layout laid flat (in `FLAT_BOX`). A piece takes the shape of the stored print area it stands for when the
 * product type has a published template; otherwise it is schematic and carries no size.
 */
export function flatPieces(
  shape: PrintShape,
  layout: PrintLayout,
  areas: readonly PrintAreaFact[],
  frame?: { widthMm?: number | undefined; heightMm?: number | undefined },
): FlatPiece[] {
  const stored = AREA_CODES[shape][layout]
    .map((code) => areas.find((area) => area.code === code))
    .filter((area) => area !== undefined);
  if (shape === "CUP" && layout === "FULL_WRAP") {
    const area = stored[0];
    const aspect = area ? area.widthMm / area.heightMm : 2.3;
    const width = Math.min(84, 44 * aspect);
    return [{ ...sector((FLAT_BOX.width - width) / 2, 6, width, aspect), area }];
  }
  const count = shape === "BAG" ? AREA_CODES.BAG[layout].length : layout === "TWO_SIDES" ? 2 : 1;
  const gap = 5;
  const aspects = Array.from({ length: count }, (_, index) => {
    const area = stored.length === count ? stored[index] : undefined;
    if (area) return area.widthMm / area.heightMm;
    if (frame?.widthMm && frame.heightMm) return frame.widthMm / frame.heightMm;
    // Schematic: a bag's gussets are narrow, everything else a little taller than wide.
    return shape === "BAG" && index % 2 === 1 && count === 4 ? 0.36 : 0.84;
  });
  const tall = Math.min(
    46,
    (88 - gap * (count - 1)) / aspects.reduce((sum, each) => sum + each, 0),
  );
  const total = aspects.reduce((sum, each) => sum + each * tall, 0) + gap * (count - 1);
  let x = (FLAT_BOX.width - total) / 2;
  return aspects.map((aspect, index) => {
    const piece = rect(x, 6, aspect * tall, tall);
    x += aspect * tall + gap;
    return { ...piece, area: stored.length === count ? stored[index] : undefined };
  });
}
