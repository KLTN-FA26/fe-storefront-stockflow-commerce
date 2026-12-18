import { z } from "zod";

import { api } from "@/lib/api/client";

import { designPath } from "./api-request";
import { preflightIssueDtoSchema } from "./design-dtos";

/**
 * `LayoutPreflightResponse` (FE-02 §A5): whether the stored document passes (no BLOCK), the colours counted over the
 * whole design against the print option's limit, the plates, how many findings go to the coordinator (REVIEW; 0 =
 * "Tự đạt"), and every finding with its level. Keys with no value are left out.
 */
export const layoutPreflightSchema = z.object({
  passed: z.boolean(),
  countedColours: z.number().int().nullish(),
  colourLimit: z.number().int().nullish(),
  plates: z.number().int().nullish(),
  reviewFlags: z.number().int().default(0),
  issues: z.array(preflightIssueDtoSchema).default([]),
});
export type LayoutPreflight = z.infer<typeof layoutPreflightSchema>;

/**
 * POST /designs/{id}/preflight (FE-02 §A5): the server's checks of the STORED document (save first), images read on
 * the server (12 at most), print files not checked. Writes nothing. 409 DESIGN_NOT_DRAFT / CONFLICT; 429 RATE_LIMITED
 * (60 an hour).
 */
export async function runServerPreflight(designId: string): Promise<LayoutPreflight> {
  const { data } = await api.post<unknown>(designPath(designId, "/preflight"));
  return layoutPreflightSchema.parse(data);
}
