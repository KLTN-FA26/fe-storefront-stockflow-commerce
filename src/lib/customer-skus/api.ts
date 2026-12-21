import { api } from "@/lib/api/client";
import { ApiError } from "@/lib/api/error";

import { plateKeepDtoSchema, type PlateKeep } from "./schemas";

/**
 * At most this many plate-keep reads in flight: the BE has no batch read, so a long order or quote asks
 * once per SKU, and the rest wait their turn instead of firing at once.
 */
export const PLATE_KEEP_CONCURRENCY = 4;

let running = 0;
const waiting: (() => void)[] = [];

/**
 * A finished read hands its slot straight to the next waiter (`running` unchanged) rather than freeing
 * it and waking the waiter: the waiter resumes a microtask later, and a call made in between would see
 * a free slot too and make it five in flight.
 */
async function inTurn<T>(run: () => Promise<T>): Promise<T> {
  if (running >= PLATE_KEEP_CONCURRENCY) {
    await new Promise<void>((resolve) => waiting.push(resolve));
  } else {
    running += 1;
  }
  try {
    return await run();
  } finally {
    const next = waiting.shift();
    if (next) next();
    else running -= 1;
  }
}

/**
 * GET /customer-skus/me/{sku}/plate-keep (BE CustomerPlateKeepController, `catalog-storefront:READ`
 * scope OWN, which the CUSTOMER role holds). 204 - no day to show (plates made for every run, not made
 * yet, retired, worn, kept without a limit) - is null: the client's envelope unwrap leaves a 204's
 * empty body as "", so the status is read here. 404 CUSTOMER_SKU_NOT_FOUND (not the customer's own
 * SKU) is null too: there is nothing to say about it.
 */
export function getPlateKeep(sku: string, signal?: AbortSignal): Promise<PlateKeep | null> {
  return inTurn(async () => {
    if (signal?.aborted) return null;
    try {
      const response = await api.get<unknown>(
        `/customer-skus/me/${encodeURIComponent(sku)}/plate-keep`,
        signal ? { signal } : {},
      );
      if (response.status === 204 || response.data === "" || response.data == null) return null;
      return plateKeepDtoSchema.parse(response.data);
    } catch (error: unknown) {
      if (error instanceof ApiError && error.status === 404) return null;
      throw error;
    }
  });
}
