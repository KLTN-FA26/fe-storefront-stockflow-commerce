import type { CustomizationTemplate, PrintArea } from "../engine/template/schema";
import type { PrintOption } from "../print-option-schema";

// What a sample is shown on to the staff who compose it: one product of each kind, the sizes and stocks the shop sells
// most of. Between them they are the cases a sample turns out differently in: a wall and flat faces, white stock and
// brown. The page that draws them knows no customer and asks the server for nothing.

export type ShownFamily = "CUP" | "BOWL" | "BOX" | "BAG";

const rules = { minDpi: 300, allowedFileFormats: ["image/png"], maxFileSizeMb: 20 };

const rect = (code: PrintArea["code"], widthMm: number, heightMm: number): PrintArea => ({
  code,
  name: code,
  xMm: 0,
  yMm: 0,
  widthMm,
  heightMm,
  shape: { type: "rect" },
  uvMapping: { meshPart: code.toLowerCase() },
});

const cup: CustomizationTemplate = {
  ...rules,
  templateId: "shown-cup",
  code: "SHOWN-CUP",
  name: "Ly giấy trắng 12oz",
  sku: "SHOWN-CUP",
  allowedFontCodes: null,
  model: {
    kind: "parametric-cup",
    topDiameterMm: 90,
    bottomDiameterMm: 60,
    heightMm: 110,
    rimMm: 3,
    bandTopOffsetMm: 6,
    bandBottomOffsetMm: 8,
    material: "paper-white",
  },
  stock: { code: "paper-white", name: "Giấy trắng", tone: "WHITE" },
  printAreas: [
    {
      ...rect("BODY", 269.39, 117.43),
      shape: {
        type: "annular-sector",
        innerRadiusMm: 230.04,
        outerRadiusMm: 327.05,
        sweepRad: 0.84894,
      },
    },
  ],
};

const bowl: CustomizationTemplate = {
  ...cup,
  templateId: "shown-bowl",
  code: "SHOWN-BOWL",
  name: "Tô giấy kraft 750 ml",
  sku: "SHOWN-BOWL",
  model: {
    kind: "parametric-cup",
    topDiameterMm: 150,
    bottomDiameterMm: 125,
    heightMm: 70,
    rimMm: 3,
    bandTopOffsetMm: 5,
    bandBottomOffsetMm: 5,
    material: "kraft",
  },
  stock: { code: "kraft", name: "Giấy kraft", tone: "DARK" },
  printAreas: [
    {
      ...rect("BODY", 442.4, 114.7),
      shape: {
        type: "annular-sector",
        innerRadiusMm: 360.5366,
        outerRadiusMm: 421.6439,
        sweepRad: 1.104525,
      },
    },
  ],
};

const box: CustomizationTemplate = {
  ...cup,
  templateId: "shown-box",
  code: "SHOWN-BOX",
  name: "Hộp giấy trắng cỡ M",
  sku: "SHOWN-BOX",
  model: {
    kind: "parametric-box",
    widthMm: 200,
    depthMm: 150,
    heightMm: 80,
    material: "kraft-white",
  },
  stock: { code: "kraft-white", name: "Bìa kraft trắng", tone: "WHITE" },
  printAreas: [
    rect("TOP", 200, 150),
    rect("FRONT", 200, 80),
    rect("BACK", 200, 80),
    rect("LEFT", 150, 80),
    rect("RIGHT", 150, 80),
    rect("BOTTOM", 200, 150),
  ],
};

const bag: CustomizationTemplate = {
  ...cup,
  templateId: "shown-bag",
  code: "SHOWN-BAG",
  name: "Túi giấy kraft cỡ M",
  sku: "SHOWN-BAG",
  model: {
    kind: "parametric-bag",
    widthMm: 260,
    gussetMm: 120,
    heightMm: 320,
    topFoldMm: 40,
    bottomMarginMm: 0,
    material: "kraft-brown",
  },
  stock: { code: "kraft-brown", name: "Kraft nâu", tone: "DARK" },
  printAreas: [
    rect("FRONT", 260, 280),
    rect("BACK", 260, 280),
    rect("LEFT", 120, 280),
    rect("RIGHT", 120, 280),
  ],
};

/** All round, in as many colours as any sample has. */
const option: PrintOption = {
  methodCode: "FLEXO",
  methodName: "In flexo",
  printLayout: "FULL_WRAP",
  inkMode: "PROCESS_SPOT",
  maxColours: 6,
  whiteInk: true,
  whiteCounts: true,
  whiteUnderbase: true,
  toneMode: "PHOTO",
  specialInks: false,
  overLimitPolicy: "BLOCK",
  bleedMm: 3,
  minTextPt: 6,
  minLineMm: 0.15,
};
const onWall: PrintOption = {
  ...option,
  safeTopMm: 3,
  safeBottomMm: 3,
  safeSideMm: 3,
  seamMode: "GLUE",
  seamGapMm: 13,
};

export interface Shown {
  family: ShownFamily;
  template: CustomizationTemplate;
  /** The same in white stock, for a sample brown paper cannot carry. */
  inWhite?: CustomizationTemplate;
  option: PrintOption;
}

const inWhite = (template: CustomizationTemplate, sku: string): CustomizationTemplate => ({
  ...template,
  templateId: sku.toLowerCase(),
  code: sku,
  sku,
  stock: { code: "kraft-white", name: "Kraft trắng", tone: "WHITE" },
});

export const SHOWN_ON: readonly Shown[] = [
  { family: "CUP", template: cup, option: onWall },
  { family: "BOWL", template: bowl, inWhite: inWhite(bowl, "SHOWN-BOWL-WHITE"), option: onWall },
  { family: "BOX", template: box, option },
  { family: "BAG", template: bag, inWhite: inWhite(bag, "SHOWN-BAG-WHITE"), option },
];
