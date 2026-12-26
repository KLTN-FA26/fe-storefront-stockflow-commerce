/**
 * The print configuration of each customizable variant the design mock knows (spec 2026-11-09
 * §4.1 `PrintConfigDto`, §5): today's parametric cup, bag and box templates, one per CUSTOMIZABLE SKU
 * of the mock catalogue — but `MOCK_SKU_WITHOUT_PRINT_CONFIG`, which answers 404 so the product page's
 * "no print configuration" path can be shown. One variant is BLOCKED and one has no carton spec, so
 * `VARIANT_UNAVAILABLE` and `NO_CARTON_SPEC` can be shown too.
 *
 * Cup numbers are precomputed from the model (2 decimals; sweep in radians to 5): inner/outer are
 * the trim radii of the unrolled annular sector, the box its flat bounding box. The engine's
 * `customizationTemplateSchema` checks that they agree with the model.
 */

import type { Model3dRef } from "@/features/product-design/engine/model3d/schema";
import type {
  BagModel,
  BoxModel,
  CupModel,
  CustomizationTemplate,
  PrintArea,
} from "@/features/product-design/engine/template/schema";

import { seedMockCatalog } from "./catalog";
import { MOCK_BOX_PRINT_OPTIONS } from "./design-print-options";
import type { PrintOption } from "@/features/product-design/print-option-schema";

export type VariantStatus = "ACTIVE" | "BLOCKED" | "OBSOLETE";

export type FileRules = { minDpi: number; formats: string[]; maxFileSizeMb: number };

/** The fixture of one variant: `design-be-contract.ts` serves it as the BE's customization template and design template. */
export type PrintConfigRow = {
  sku: string;
  product: { slug: string; title: string; status: string };
  variantStatus: VariantStatus;
  /** docs 12 BR-05, B25: required before submitting. */
  hasCartonSpec: boolean;
  template: CustomizationTemplate;
  /** The `.glb` beside the template (spec 2026-11-13 §3); only `MOCK_SKU_WITH_MODEL3D` has one. */
  model3d?: Model3dRef | null;
  fileRules: FileRules;
  /** FE-02 §A1: the template's print options; absent = `MOCK_PRINT_OPTIONS` (`design-print-options.ts`). */
  printOptions?: readonly PrintOption[];
};

/** docs open-questions B34 defaults: 300 DPI, PNG/JPG, 50 MB; formats as lowercase MIME types. */
export const DEFAULT_FILE_RULES: FileRules = {
  minDpi: 300,
  formats: ["image/png", "image/jpeg"],
  maxFileSizeMb: 50,
};

/** A product status that still takes designs (docs 12 BR-01). */
const USABLE_PRODUCT_STATUSES = ["APPROVED", "PUBLISHED"];

/** docs 12 BR-01, catalog BR-14: an ACTIVE variant of a usable product. */
export const isUsable = (config: PrintConfigRow) =>
  config.variantStatus === "ACTIVE" && USABLE_PRODUCT_STATUSES.includes(config.product.status);

/** The template's own rules are the variant's file rules: one source for both. */
const templateRules = () => ({
  minDpi: DEFAULT_FILE_RULES.minDpi,
  allowedFileFormats: [...DEFAULT_FILE_RULES.formats],
  maxFileSizeMb: DEFAULT_FILE_RULES.maxFileSizeMb,
});

interface CupSpec {
  code: string;
  name: string;
  sku: string;
  /** Top diameter, bottom diameter and height of the cup. */
  size: [top: number, bottom: number, height: number];
  /** Print band offsets from the rim and from the base. */
  band: [top: number, bottom: number];
  material: CupModel["material"];
  sector: { innerMm: number; outerMm: number; sweepRad: number };
  box: [width: number, height: number];
}

/**
 * The BE's six seeded print materials (V20270420000100): the mock template carries its material's facts as the BE's
 * reads send them (`material`), so the studio's tone-driven rules run on the mock too.
 */
const MOCK_STOCKS: Readonly<Record<string, NonNullable<CustomizationTemplate["stock"]>>> = {
  "paper-white": { code: "paper-white", name: "Giấy trắng", tone: "WHITE" },
  kraft: {
    code: "kraft",
    name: "Giấy kraft",
    tone: "DARK",
    customerNote:
      "Trên giấy kraft, màu in sẽ tối và trầm hơn; màu trắng hoặc rất nhạt có thể không lên rõ.",
  },
  "pet-clear": { code: "pet-clear", name: "Nhựa PET trong", tone: "OTHER" },
  pp: { code: "pp", name: "Nhựa PP", tone: "OTHER" },
  "kraft-brown": {
    code: "kraft-brown",
    name: "Kraft nâu",
    tone: "DARK",
    customerNote:
      "Trên giấy kraft nâu, màu in sẽ tối và trầm hơn; màu trắng hoặc rất nhạt có thể không lên rõ.",
  },
  "kraft-white": { code: "kraft-white", name: "Kraft trắng", tone: "WHITE" },
};

const stockOf = (material: string) => {
  const stock = MOCK_STOCKS[material];
  return stock ? { stock } : {};
};

function cupTemplate(spec: CupSpec): CustomizationTemplate {
  const [topDiameterMm, bottomDiameterMm, heightMm] = spec.size;
  const [bandTopOffsetMm, bandBottomOffsetMm] = spec.band;
  const [widthMm, boxHeightMm] = spec.box;
  return {
    templateId: `tpl-${spec.code.toLowerCase()}`,
    code: spec.code,
    name: spec.name,
    sku: spec.sku,
    ...templateRules(),
    allowedFontCodes: null,
    model: {
      kind: "parametric-cup",
      topDiameterMm,
      bottomDiameterMm,
      heightMm,
      rimMm: 3,
      bandTopOffsetMm,
      bandBottomOffsetMm,
      material: spec.material,
    },
    ...stockOf(spec.material),
    printAreas: [
      {
        code: "BODY",
        name: "Thân ly",
        xMm: 0,
        yMm: 0,
        widthMm,
        heightMm: boxHeightMm,
        shape: {
          type: "annular-sector",
          innerRadiusMm: spec.sector.innerMm,
          outerRadiusMm: spec.sector.outerMm,
          sweepRad: spec.sector.sweepRad,
        },
        uvMapping: { meshPart: "body" },
      },
    ],
  };
}

interface BagSpec {
  code: string;
  name: string;
  sku: string;
  /** Width, gusset and height of the bag; the printable height is the height less the top fold and bottom margin. */
  size: [width: number, gusset: number, height: number];
  topFoldMm: number;
  bottomMarginMm: number;
  material: BagModel["material"];
}

/** A flat print area as large as the face it covers. */
const flatFace = (
  code: PrintArea["code"],
  name: string,
  widthMm: number,
  heightMm: number,
): PrintArea => ({
  code,
  name,
  xMm: 0,
  yMm: 0,
  widthMm,
  heightMm,
  shape: { type: "rect" },
  uvMapping: { meshPart: code.toLowerCase() },
});

function bagTemplate(spec: BagSpec): CustomizationTemplate {
  const [widthMm, gussetMm, heightMm] = spec.size;
  const printableMm = heightMm - spec.topFoldMm - spec.bottomMarginMm;
  return {
    templateId: `tpl-${spec.code.toLowerCase()}`,
    code: spec.code,
    name: spec.name,
    sku: spec.sku,
    ...templateRules(),
    allowedFontCodes: null,
    model: {
      kind: "parametric-bag",
      widthMm,
      gussetMm,
      heightMm,
      topFoldMm: spec.topFoldMm,
      bottomMarginMm: spec.bottomMarginMm,
      material: spec.material,
    },
    ...stockOf(spec.material),
    printAreas: [
      flatFace("FRONT", "Mặt trước", widthMm, printableMm),
      flatFace("BACK", "Mặt sau", widthMm, printableMm),
      flatFace("LEFT", "Hông trái", gussetMm, printableMm),
      flatFace("RIGHT", "Hông phải", gussetMm, printableMm),
    ],
  };
}

interface BoxSpec {
  code: string;
  name: string;
  sku: string;
  /** Width along the front, depth and height of the closed box; it prints on all six faces, to the edge. */
  size: [width: number, depth: number, height: number];
  material: BoxModel["material"];
}

function boxTemplate(spec: BoxSpec): CustomizationTemplate {
  const [widthMm, depthMm, heightMm] = spec.size;
  return {
    templateId: `tpl-${spec.code.toLowerCase()}`,
    code: spec.code,
    name: spec.name,
    sku: spec.sku,
    ...templateRules(),
    allowedFontCodes: null,
    model: { kind: "parametric-box", widthMm, depthMm, heightMm, material: spec.material },
    // The same code as the white bag's paper, by another name: a box is folded from board.
    stock: { code: spec.material, name: "Bìa kraft trắng", tone: "WHITE" },
    printAreas: [
      flatFace("TOP", "Mặt nắp", widthMm, depthMm),
      flatFace("FRONT", "Mặt trước", widthMm, heightMm),
      flatFace("BACK", "Mặt sau", widthMm, heightMm),
      flatFace("LEFT", "Mặt trái", depthMm, heightMm),
      flatFace("RIGHT", "Mặt phải", depthMm, heightMm),
      flatFace("BOTTOM", "Mặt đáy", widthMm, depthMm),
    ],
  };
}

const cup8oz = {
  size: [80, 56, 92],
  band: [6, 8],
  sector: { innerMm: 224.49, outerMm: 303.26, sweepRad: 0.81266 },
  box: [239.73, 97.06],
} satisfies Partial<CupSpec>;

const cup12oz = {
  size: [90, 60, 110],
  band: [6, 8],
  material: "paper-white",
  sector: { innerMm: 230.04, outerMm: 327.05, sweepRad: 0.84894 },
  box: [269.39, 117.43],
} satisfies Partial<CupSpec>;

/** Shown when the variant has no carton spec yet (submitting fails with NO_CARTON_SPEC). */
export const MOCK_SKU_WITHOUT_CARTON_SPEC = "CUP-PAPER-8OZ-KRAFT";
/** A BLOCKED variant: starting a design on it is VARIANT_UNAVAILABLE. */
export const MOCK_BLOCKED_SKU = "CUP-KRAFT-16OZ";
/** A seeded CUSTOMIZABLE SKU with no print configuration: its customization lists no template. */
export const MOCK_SKU_WITHOUT_PRINT_CONFIG = "BAG-KRAFT-L";

const TEMPLATES: CustomizationTemplate[] = [
  cupTemplate({
    ...cup8oz,
    code: "CUP8-WHT",
    name: "Ly giấy 8oz trắng – thân ly",
    sku: "CUP-PAPER-8OZ-WHT",
    material: "paper-white",
  }),
  cupTemplate({
    ...cup8oz,
    code: "CUP8-KRAFT",
    name: "Ly giấy 8oz kraft – thân ly",
    sku: MOCK_SKU_WITHOUT_CARTON_SPEC,
    material: "kraft",
  }),
  cupTemplate({
    ...cup12oz,
    code: "CUP12-BODY",
    name: "Ly giấy 12oz – thân ly",
    sku: "CUP-PAPER-12OZ-WHT",
  }),
  cupTemplate({
    ...cup12oz,
    code: "CUP12-LOGO",
    name: "Ly giấy in logo 12oz – thân ly",
    sku: "CUP-CUSTOM-LOGO",
  }),
  cupTemplate({
    code: "CUP16-KRAFT",
    name: "Ly giấy kraft 16oz – thân ly",
    sku: MOCK_BLOCKED_SKU,
    size: [90, 60, 135],
    band: [6, 8],
    material: "kraft",
    sector: { innerMm: 279.66, outerMm: 401.49, sweepRad: 0.69386 },
    box: [273.03, 138.49],
  }),
  cupTemplate({
    code: "PET500-BODY",
    name: "Ly nhựa PET 500ml – thân ly",
    sku: "CUP-PET-500ML",
    size: [95, 60, 150],
    band: [10, 10],
    material: "pet-clear",
    sector: { innerMm: 268.89, outerMm: 399.9, sweepRad: 0.7281 },
    box: [284.78, 148.64],
  }),
  cupTemplate({
    ...cup12oz,
    code: "CUP12-KRAFT",
    name: "Ly giấy kraft 12oz – thân ly",
    sku: "CUP-KRAFT-12OZ",
    material: "kraft",
  }),
  cupTemplate({
    code: "PP500-BODY",
    name: "Ly nhựa PP mờ 500ml – thân ly",
    sku: "CUP-PP-500ML",
    size: [95, 60, 145],
    band: [10, 10],
    material: "pp",
    sector: { innerMm: 260.38, outerMm: 386.43, sweepRad: 0.75285 },
    box: [284.1, 144.28],
  }),
  cupTemplate({
    code: "PP700-BODY",
    name: "Ly nhựa PP mờ 700ml – thân ly",
    sku: "CUP-PP-700ML",
    size: [95, 60, 178],
    band: [10, 10],
    material: "pp",
    sector: { innerMm: 316.61, outerMm: 475.47, sweepRad: 0.61476 },
    box: [287.72, 173.7],
  }),
  bagTemplate({
    code: "BAGM-4F",
    name: "Túi kraft size M – in 4 mặt",
    sku: "BAG-KRAFT-M",
    size: [260, 120, 320],
    topFoldMm: 40,
    bottomMarginMm: 0,
    material: "kraft-brown",
  }),
  bagTemplate({
    code: "BAGS-4F",
    name: "Túi kraft cỡ nhỏ – in 4 mặt",
    sku: "BAG-KRAFT-S",
    size: [200, 100, 260],
    topFoldMm: 40,
    bottomMarginMm: 0,
    material: "kraft-brown",
  }),
  bagTemplate({
    code: "BAGWM-4F",
    name: "Túi giấy trắng size M – in 4 mặt",
    sku: "BAG-WHITE-M",
    size: [260, 120, 320],
    topFoldMm: 40,
    bottomMarginMm: 0,
    material: "kraft-white",
  }),
  boxTemplate({
    code: "BOXM-6F",
    name: "Hộp bánh giấy trắng cỡ M – in 6 mặt",
    sku: "BOX-WHITE-M",
    size: [200, 150, 80],
    material: "kraft-white",
  }),
];

/**
 * The one mock variant with a `.glb` (`public/models/sample-cup-12oz.glb`, built from the 12 oz cup's
 * numbers by `scripts/make-sample-glb.mjs`): the studio, the preview and "Xem 3D" can be seen with a
 * real model on the mock. `CUP12-LOGO` shares the size spec but not the file.
 */
export const MOCK_SKU_WITH_MODEL3D = "CUP-PAPER-12OZ-WHT";
const MOCK_MODEL3D: Model3dRef = {
  url: "/models/sample-cup-12oz.glb",
  surfaces: [{ printAreaCode: "BODY", meshName: "print:BODY" }],
};

const CATALOG = seedMockCatalog();

/** The mock catalogue's product of a SKU: its slug and title. */
function catalogProductOf(sku: string) {
  const product = CATALOG.find((p) => p.variants.some((v) => v.sku === sku));
  if (!product) throw new Error(`The mock catalogue has no SKU ${sku}`);
  return { slug: product.slug, title: product.title, status: "PUBLISHED" };
}

/** The print configuration by SKU: it hangs off the variant (BE decision D5). */
export const MOCK_PRINT_CONFIGS: Readonly<Record<string, PrintConfigRow>> = Object.fromEntries(
  TEMPLATES.map((template): [string, PrintConfigRow] => [
    template.sku,
    {
      sku: template.sku,
      product: catalogProductOf(template.sku),
      variantStatus: template.sku === MOCK_BLOCKED_SKU ? "BLOCKED" : "ACTIVE",
      hasCartonSpec: template.sku !== MOCK_SKU_WITHOUT_CARTON_SPEC,
      template,
      ...(template.sku === MOCK_SKU_WITH_MODEL3D ? { model3d: structuredClone(MOCK_MODEL3D) } : {}),
      fileRules: structuredClone(DEFAULT_FILE_RULES),
      ...(template.model.kind === "parametric-box" ? { printOptions: MOCK_BOX_PRINT_OPTIONS } : {}),
    },
  ]),
);

const DEFAULT_BAG_SKU = "BAG-KRAFT-M";
const DEFAULT_CUP_SKU = "CUP-PET-500ML";

/**
 * The print configuration of a variant, or null when it has none. A product of the mock catalogue
 * has one only for its own SKUs listed above (the server checks the SKU belongs to the product).
 */
export function printConfigFor(slug: string, sku: string): PrintConfigRow | null {
  if (CATALOG.some((p) => p.slug === slug)) {
    const config = MOCK_PRINT_CONFIGS[sku];
    return config && config.product.slug === slug ? structuredClone(config) : null;
  }
  // ASSUMPTION (mock only): a product the mock catalogue does not know — the real catalogue's when
  // USE_MOCK=false — gets the default kraft bag when its slug says "tui"/"bag", else the default PET
  // cup, for the asked SKU, titled by its slug (spec 2026-11-09 §5).
  const base = structuredClone(
    MOCK_PRINT_CONFIGS[/tui|bag/.test(slug) ? DEFAULT_BAG_SKU : DEFAULT_CUP_SKU]!,
  );
  return {
    ...base,
    sku,
    product: { slug, title: slug, status: "PUBLISHED" },
    template: { ...base.template, sku },
  };
}
