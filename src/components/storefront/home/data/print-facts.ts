/**
 * The print methods as the home page states them. Every figure here is the system's print configuration, read from
 * the public print-facts endpoint (contract HOP-DONG-API-B.md, B7b): the method's name, its colour limit, whether it
 * prints white ink, the quantity an order usually starts from and the days of printing. Nothing is typed into the
 * page: what the endpoint does not serve (thinnest line, smallest text, kind of image) is not shown, and when the
 * endpoint cannot be reached the page shows no figure at all.
 */

export interface PrintMethodFact {
  code: string;
  name: string;
  maxColours: number;
  whiteInk: boolean;
  /** Pieces an order of this method usually starts from; missing when the method declares none. */
  minQuantity?: number | undefined;
  /** Working days of printing alone; missing when the method declares none. */
  leadTimeDays?: number | undefined;
  offers: readonly PrintOffer[];
}

export type PrintLayout = "ONE_SIDE" | "TWO_SIDES" | "FULL_WRAP";
export type PrintShape = "CUP" | "BAG";

/** One cell of the configuration's matrix: this method prints this product type in this layout. */
export interface PrintOffer {
  productTypeCode: string;
  layout: PrintLayout;
  /** The print frame this cell declares, in millimetres; missing when the layout has no frame. */
  frameWidthMm?: number | undefined;
  frameHeightMm?: number | undefined;
}

/** One print area of a published template: the flat bounding box the system stores for it. */
export interface PrintAreaFact {
  code: string;
  name: string;
  widthMm: number;
  heightMm: number;
  shape: "rect" | "annular-sector";
}

export interface PrintTemplateFact {
  name: string;
  variantName?: string | undefined;
  printAreas: readonly PrintAreaFact[];
}

export interface PrintProductType {
  code: string;
  name: string;
  shape: PrintShape;
  /** Published templates of this type, each with its own print areas; empty when none is published. */
  templates: readonly PrintTemplateFact[];
}

export interface PrintFacts {
  /** ISO time the configuration was read. */
  asOf: string;
  methods: readonly PrintMethodFact[];
  productTypes: readonly PrintProductType[];
}

const REVALIDATE_SECONDS = 300;
const TIMEOUT_MS = 4000;

const positive = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? value : undefined;

const LAYOUTS: readonly PrintLayout[] = ["ONE_SIDE", "TWO_SIDES", "FULL_WRAP"];

function offerOf(raw: unknown): PrintOffer | null {
  if (typeof raw !== "object" || raw === null) return null;
  const row = raw as Record<string, unknown>;
  const layout = LAYOUTS.find((known) => known === row.layout);
  return typeof row.productTypeCode === "string" && layout
    ? {
        productTypeCode: row.productTypeCode,
        layout,
        frameWidthMm: positive(row.frameWidthMm),
        frameHeightMm: positive(row.frameHeightMm),
      }
    : null;
}

/** One method of the endpoint's answer; a row without a code, a name or a colour limit is not a method. */
function methodOf(raw: unknown): PrintMethodFact | null {
  if (typeof raw !== "object" || raw === null) return null;
  const row = raw as Record<string, unknown>;
  const maxColours = positive(row.maxColours);
  if (typeof row.code !== "string" || typeof row.name !== "string" || maxColours === undefined)
    return null;
  return {
    code: row.code,
    name: row.name,
    maxColours,
    whiteInk: row.whiteInk === true,
    minQuantity: positive(row.minOrderQuantity),
    leadTimeDays: positive(row.leadTimeDays),
    offers: Array.isArray(row.offers)
      ? row.offers.map(offerOf).filter((offer) => offer !== null)
      : [],
  };
}

function productTypeOf(raw: unknown): PrintProductType | null {
  if (typeof raw !== "object" || raw === null) return null;
  const row = raw as Record<string, unknown>;
  if (typeof row.code !== "string" || typeof row.name !== "string") return null;
  if (row.shape !== "CUP" && row.shape !== "BAG") return null;
  const templates = Array.isArray(row.templates)
    ? row.templates.map(templateOf).filter((each) => each !== null)
    : [];
  return { code: row.code, name: row.name, shape: row.shape, templates };
}

function templateOf(raw: unknown): PrintTemplateFact | null {
  if (typeof raw !== "object" || raw === null) return null;
  const row = raw as Record<string, unknown>;
  if (typeof row.name !== "string") return null;
  const printAreas = Array.isArray(row.printAreas)
    ? row.printAreas.map(areaOf).filter((each) => each !== null)
    : [];
  return printAreas.length > 0
    ? {
        name: row.name,
        variantName: typeof row.variantName === "string" ? row.variantName : undefined,
        printAreas,
      }
    : null;
}

function areaOf(raw: unknown): PrintAreaFact | null {
  if (typeof raw !== "object" || raw === null) return null;
  const row = raw as Record<string, unknown>;
  const widthMm = positive(row.widthMm);
  const heightMm = positive(row.heightMm);
  if (typeof row.code !== "string" || typeof row.name !== "string" || !widthMm || !heightMm)
    return null;
  return {
    code: row.code,
    name: row.name,
    widthMm,
    heightMm,
    shape: row.shape === "annular-sector" ? "annular-sector" : "rect",
  };
}

/** Reads the endpoint's body, bare or inside the API's `data` envelope. */
export function parsePrintFacts(body: unknown, asOf: string): PrintFacts | null {
  if (typeof body !== "object" || body === null) return null;
  const outer = body as Record<string, unknown>;
  const inner =
    typeof outer.data === "object" && outer.data !== null
      ? (outer.data as Record<string, unknown>)
      : outer;
  if (!Array.isArray(inner.methods)) return null;
  const methods = inner.methods.map(methodOf).filter((row) => row !== null);
  const productTypes = Array.isArray(inner.productTypes)
    ? inner.productTypes.map(productTypeOf).filter((row) => row !== null)
    : [];
  return methods.length > 0 ? { asOf, methods, productTypes } : null;
}

/**
 * The print configuration, read on the server and kept for five minutes (the endpoint's own cache time). Answers
 * `null` when the address is not configured, the endpoint does not answer or its answer is not understood: the page
 * then leaves the figures out instead of showing stale or invented ones.
 */
export async function loadPrintFacts(): Promise<PrintFacts | null> {
  const base = process.env.API_URL;
  if (!base) return null;
  try {
    const response = await fetch(`${base.replace(/\/$/, "")}/public/print-facts`, {
      headers: { Accept: "application/json" },
      next: { revalidate: REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return null;
    return parsePrintFacts(await response.json(), new Date().toISOString());
  } catch {
    return null;
  }
}

/** A column is shown only when every method has its figure: a half-filled column reads as "none" for the gaps. */
export function hasEvery(
  rows: readonly PrintMethodFact[],
  key: "minQuantity" | "leadTimeDays",
): boolean {
  return rows.length > 0 && rows.every((row) => typeof row[key] === "number" && row[key] > 0);
}

export interface LayoutMethod {
  name: string;
  frameWidthMm?: number | undefined;
  frameHeightMm?: number | undefined;
}

/**
 * The layouts a product type is printed in, each with the methods that print it so (in the configured order) and
 * the frame each method's cell declares, where it declares one.
 */
export function layoutsOf(
  facts: PrintFacts,
  productTypeCode: string,
): { layout: PrintLayout; methods: LayoutMethod[] }[] {
  return LAYOUTS.map((layout) => ({
    layout,
    methods: facts.methods.flatMap((method) => {
      const offer = method.offers.find(
        (each) => each.productTypeCode === productTypeCode && each.layout === layout,
      );
      return offer
        ? [
            {
              name: method.name,
              frameWidthMm: offer.frameWidthMm,
              frameHeightMm: offer.frameHeightMm,
            },
          ]
        : [];
    }),
  })).filter((row) => row.methods.length > 0);
}

/** The flat print area of a cup's wall (the first one stored as an annular sector), or null when none is published. */
export function cupWrapArea(facts: PrintFacts | null): PrintAreaFact | null {
  for (const type of facts?.productTypes ?? []) {
    for (const template of type.templates) {
      const area = template.printAreas.find((each) => each.shape === "annular-sector");
      if (area) return area;
    }
  }
  return null;
}
