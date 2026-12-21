/**
 * The four print methods as the home page states them. What a method can print (colours, line, text) is the seed of
 * `product.print_methods` (BE `V20270410000200:25-28`) and changes only with a migration, so it is kept here. The
 * minimum quantity and the print days are configuration the Production Coordinator edits (`V20270415000100`): they
 * are never typed into the page. They come from the public print-facts endpoint once the BE opens it (contract
 * HOP-DONG-API-B.md); until then `loadPrintTerms` answers nothing and every figure of that kind is hidden.
 */

export type PrintMethodCode = "SCREEN" | "FLEXO" | "DRY_OFFSET" | "OFFSET";
export type PrintImageKind = "SOLID" | "PHOTO";

export interface PrintMethodCapability {
  code: PrintMethodCode;
  name: string;
  maxColours: number;
  imageKind: PrintImageKind;
  /** Thinnest line, mm. */
  minLineMm: number;
  /** Smallest text, pt. */
  minTextPt: number;
}

/** The configured figures of one method; each may be missing. */
export interface PrintMethodTerms {
  code: PrintMethodCode;
  /** Pieces an order of this method usually starts from. */
  minQuantity?: number | undefined;
  /** Working days of printing alone. */
  leadTimeDays?: number | undefined;
}

export interface PrintTerms {
  /** ISO date the configuration was read. */
  asOf: string;
  methods: readonly PrintMethodTerms[];
}

export const PRINT_METHODS: readonly PrintMethodCapability[] = [
  {
    code: "SCREEN",
    name: "In lụa",
    maxColours: 3,
    imageKind: "SOLID",
    minLineMm: 0.35,
    minTextPt: 8,
  },
  {
    code: "FLEXO",
    name: "In flexo",
    maxColours: 6,
    imageKind: "PHOTO",
    minLineMm: 0.15,
    minTextPt: 6,
  },
  {
    code: "DRY_OFFSET",
    name: "In offset khô",
    maxColours: 6,
    imageKind: "SOLID",
    minLineMm: 0.18,
    minTextPt: 6,
  },
  {
    code: "OFFSET",
    name: "In offset",
    maxColours: 6,
    imageKind: "PHOTO",
    minLineMm: 0.1,
    minTextPt: 6,
  },
];

export const IMAGE_KIND_LABEL: Record<PrintImageKind, string> = {
  SOLID: "Mảng màu đặc",
  PHOTO: "Ảnh, chuyển sắc",
};

/**
 * The configured minimum quantity and print days. No public endpoint serves them yet, so this answers `null` and the
 * page shows neither column, neither FAQ answer. When the endpoint exists, fetch it here (server side, revalidated)
 * and map its rows to `PrintTerms`: nothing else on the page changes.
 */
export async function loadPrintTerms(): Promise<PrintTerms | null> {
  return null;
}

export interface PrintMethodRow extends PrintMethodCapability {
  minQuantity: number | undefined;
  leadTimeDays: number | undefined;
}

/** The capability rows joined with whatever terms are known. */
export function printMethodRows(terms: PrintTerms | null): PrintMethodRow[] {
  return PRINT_METHODS.map((method) => {
    const found = terms?.methods.find((row) => row.code === method.code);
    return { ...method, minQuantity: found?.minQuantity, leadTimeDays: found?.leadTimeDays };
  });
}

/** A column is shown only when every method has its figure: a half-filled column reads as "none" for the gaps. */
export function hasEvery(
  rows: readonly PrintMethodRow[],
  key: "minQuantity" | "leadTimeDays",
): boolean {
  return rows.length > 0 && rows.every((row) => typeof row[key] === "number" && row[key] > 0);
}
