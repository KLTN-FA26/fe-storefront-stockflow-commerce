import { MOCK_SAMPLES, sampleDrawingOf } from "@/lib/api/mock-fixtures/library-samples";

import {
  createSizer,
  createSurfaces,
  emptyDocument,
  normalizeInks,
  runPreflight,
  type CustomizationTemplate,
  type DesignDocument,
  type FontRegistry,
} from "../engine";
import { bagM, boxM, cup12oz, fakeMeasure } from "../engine/__tests__/fixtures";
import { parseArtPath } from "../engine/artwork/path";
import { migrateDocument } from "../engine/document/factory";
import { documentForSave } from "../engine/document/library";
import type { LibraryDrawing } from "../engine/document/schema";
import { artworkFormOf, type PrintOption } from "../print-option-schema";
import { readArts } from "../samples/art";
import { artOf } from "../samples/layout";
import type { SampleSetting } from "../samples/pieces";
import { samplesOf, type Sample } from "../samples/samples";
import { FACES } from "../samples/typefaces";
import { sampleDrawingSchema, sampleListDtoSchema } from "../schemas-sample";

// The products samples are laid on in the tests, printed by the rules of the shop's catalogue.

/** A 750 ml soup bowl in brown paper: a cup's wall, but low and wide. */
const bowl750: CustomizationTemplate = {
  ...cup12oz,
  templateId: "tpl-bowl-750",
  code: "BOWL-750",
  sku: "BOWL-KRAFT-750",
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
  printAreas: cup12oz.printAreas.map((area) => ({
    ...area,
    widthMm: 442.4,
    heightMm: 114.7,
    shape: {
      type: "annular-sector",
      innerRadiusMm: 360.5366,
      outerRadiusMm: 421.6439,
      sweepRad: 1.104525,
    },
  })),
};
const clearCup: CustomizationTemplate = {
  ...cup12oz,
  templateId: "tpl-cup-clear",
  sku: "CUP-PET-12OZ",
  stock: { code: "pet-clear", name: "Nhựa PET trong", tone: "OTHER" },
};
const whiteBag: CustomizationTemplate = {
  ...bagM,
  templateId: "tpl-bag-white",
  sku: "BAG-WHITE-M",
  stock: { code: "kraft-white", name: "Kraft trắng", tone: "WHITE" },
};
const flexo: PrintOption = {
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
const screen: PrintOption = {
  ...flexo,
  methodCode: "SCREEN",
  methodName: "In lụa",
  printLayout: "ONE_SIDE",
  inkMode: "SPOT",
  toneMode: "SOLID",
  maxColours: 3,
  bleedMm: 0,
  minTextPt: 8,
  minLineMm: 0.35,
};
const margins = { safeTopMm: 3, safeBottomMm: 3, safeSideMm: 3 };
const allRound: PrintOption = { ...flexo, ...margins, seamMode: "GLUE", seamGapMm: 13 };
const framed: PrintOption = { ...screen, ...margins, frameWidthMm: 60 };

export const PRODUCTS = {
  "a paper cup, all round": [cup12oz, allRound],
  "a paper cup, one frame": [cup12oz, framed],
  "a clear cup, all round": [clearCup, { ...allRound, seamMode: "GAP", seamGapMm: 5 }],
  "a clear cup, two frames": [clearCup, { ...framed, printLayout: "TWO_SIDES" }],
  "a brown bowl, all round": [bowl750, allRound],
  "a brown bowl, one frame": [bowl750, framed],
  "a brown bag, all faces": [bagM, flexo],
  "a brown bag, one face": [bagM, screen],
  "a white bag, two faces": [whiteBag, { ...flexo, printLayout: "TWO_SIDES" }],
  "a box, all six faces": [boxM, flexo],
  "a box, the lid alone": [boxM, screen],
} satisfies Record<string, [CustomizationTemplate, PrintOption]>;
export type ProductName = keyof typeof PRODUCTS;

export const fonts: FontRegistry = Object.fromEntries(
  Object.values(FACES).map(({ code, bold }) => [
    code,
    { label: code, family: code, bold, italic: false },
  ]),
);

/** The first samples of the library, as the studio reads them. */
export const SAMPLES = samplesOf(sampleListDtoSchema.parse(MOCK_SAMPLES).items);
export function sampleNamed(name: string): Sample {
  const sample = SAMPLES.find((one) => one.name === name);
  if (!sample) throw new Error(`No sample "${name}"`);
  return sample;
}

const art = await readArts(SAMPLES.flatMap(artOf), async (key) =>
  sampleDrawingSchema.parse(await sampleDrawingOf(key)),
);

/** What a sample is laid with on `product`, and an empty design of it. */
export function settingOf(product: ProductName, isOneInk = false) {
  const [template, option]: [CustomizationTemplate, PrintOption] = PRODUCTS[product];
  let ids = 0;
  const setting: SampleSetting = {
    template,
    option,
    isOneInk,
    surfaces: createSurfaces(template, artworkFormOf(option)),
    fonts,
    fontCodes: Object.keys(fonts),
    measure: fakeMeasure,
    art,
    newId: () => `el-${++ids}`,
  };
  const { methodCode, printLayout: layout } = option;
  const blank: DesignDocument = {
    ...emptyDocument(template),
    schemaVersion: 2,
    print: { methodCode, layout, underbase: false, inks: [] },
  };
  return { setting, blank };
}

/** What the studio's check finds wrong with `doc`, saved. */
export function failsOf(doc: DesignDocument, { template, option, surfaces }: SampleSetting) {
  const { issues } = runPreflight({
    document: normalizeInks(doc),
    template,
    surfaces,
    sizer: createSizer(fonts, fakeMeasure),
    assets: { logo: { contentType: "image/png", sizeBytes: 1000, status: "ready" } },
    fontStatus: {},
    servedFontCodes: Object.keys(fonts),
    variant: { usable: true, hasCartonSpec: true, printOptions: option ? [option] : [] },
  });
  return issues
    .filter(({ level }) => level === "fail")
    .map(({ ruleId, surfaceCode, message }) => `${ruleId} ${surfaceCode ?? ""} ${message}`);
}

/** Units of a drawing the server lets its outline leave the frame by. */
const SPILL = 1;
/** Points looked at along each curve. */
const CURVE_STEPS = 12;
const strays = new Map<string, boolean>();

/** Whether an outline of `drawing` leaves its frame, which is what stands for it on the print area. */
function leavesFrame(key: string, { width, height, shapes }: LibraryDrawing): boolean {
  const known = strays.get(key);
  if (known !== undefined) return known;
  let [x, y] = [0, 0];
  const out = (px: number, py: number) =>
    px < -SPILL || py < -SPILL || px > width + SPILL || py > height + SPILL;
  const stray = shapes
    .flatMap(({ d }) => parseArtPath(d))
    .some((cmd) => {
      if (cmd.c === "Z") return false;
      const from = [x, y] as const;
      [x, y] = [cmd.x, cmd.y];
      if (cmd.c !== "C") return out(x, y);
      return Array.from({ length: CURVE_STEPS }, (_, i) => (i + 1) / CURVE_STEPS).some((t) => {
        const on = (a: number, b: number, c: number, d: number) =>
          (1 - t) ** 3 * a + 3 * (1 - t) ** 2 * t * b + 3 * (1 - t) * t ** 2 * c + t ** 3 * d;
        return out(on(from[0], cmd.x1, cmd.x2, cmd.x), on(from[1], cmd.y1, cmd.y2, cmd.y));
      });
    });
  strays.set(key, stray);
  return stray;
}

/** Why the server would not store `doc`: it reads every drawing again, and holds an element's to its frame. */
export function refusalsOf(doc: DesignDocument): string[] {
  const { library = {}, surfaces } = migrateDocument(
    JSON.parse(JSON.stringify(documentForSave(doc))),
  );
  return Object.values(surfaces)
    .flatMap(({ elements }) => elements)
    .flatMap((el) => {
      const drawing = el.type === "shape" ? library[el.drawing] : undefined;
      return el.type === "shape" && drawing && leavesFrame(el.drawing, drawing)
        ? [`${drawing.name} leaves its frame`]
        : [];
    });
}
