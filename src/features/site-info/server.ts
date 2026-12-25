import { cache } from "react";

import { IS_MOCK } from "@/lib/config";

import { SITE_INFO_PATHS } from "./paths";
import { printFactsDtoSchema, sellerProfileDtoSchema } from "./schemas";

import type { z } from "zod";

/**
 * The two public reads as the server makes them, for Server Components only: the pages then carry the words in their
 * HTML and the browser needs neither the query nor what it stands on (axios, zod). Kept for five minutes, as the home
 * page keeps its print facts (components/storefront/home/data/print-facts.ts); the same address and headers, so the
 * two share one answer.
 *
 * Never the API client (`api.ts`): it belongs to the browser, with its session and its stores.
 */

const REVALIDATE_SECONDS = 300;
/** A page waits this long at most for a back end that does not answer, and only while nothing was ever kept. */
const TIMEOUT_MS = 4000;

/** Under USE_MOCK the answers are the browser's mock adapter's: a page must not mix the real back end's into them. */
const backEnd = () => (IS_MOCK ? null : process.env.API_URL?.replace(/\/$/, "") || null);

/** Whether the server has a back end to read from; without one the blocks go straight to the browser's own reads. */
export const canReadOnServer = (): boolean => backEnd() !== null;

/** What a successful answer carries, bare or in the API's envelope; the BE leaves `data` out when it is null. */
function payloadOf(body: unknown): unknown {
  if (typeof body !== "object" || body === null || !("success" in body)) return body;
  return "data" in body ? body.data : null;
}

/** Null when the back end is not configured, does not answer in time, or answers something not understood. */
async function read<T>(path: string, schema: z.ZodType<T>): Promise<T | null> {
  const base = backEnd();
  if (base === null) return null;
  try {
    const response = await fetch(`${base}${path}`, {
      headers: { Accept: "application/json" },
      next: { revalidate: REVALIDATE_SECONDS },
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!response.ok) return null;
    const parsed = schema.safeParse(payloadOf(await response.json()));
    return parsed.success ? parsed.data : null;
  } catch {
    return null;
  }
}

// `cache`: several blocks of one page ask for the same thing, and a fetch with a signal is not shared by itself.
export const readSellerProfile = cache(() => read(SITE_INFO_PATHS.seller, sellerProfileDtoSchema));
export const readPrintFacts = cache(() => read(SITE_INFO_PATHS.printFacts, printFactsDtoSchema));
