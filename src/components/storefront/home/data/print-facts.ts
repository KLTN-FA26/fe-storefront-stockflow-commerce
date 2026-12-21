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
}

export interface PrintFacts {
  /** ISO time the configuration was read. */
  asOf: string;
  methods: readonly PrintMethodFact[];
}

const REVALIDATE_SECONDS = 300;
const TIMEOUT_MS = 4000;

const positive = (value: unknown): number | undefined =>
  typeof value === "number" && Number.isFinite(value) && value > 0 ? value : undefined;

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
  return methods.length > 0 ? { asOf, methods } : null;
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
