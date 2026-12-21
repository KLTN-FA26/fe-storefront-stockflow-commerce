import { z } from "zod";

// BE PlateKeepResponse (order module, origin/develop d42c808a0), the answer of
// GET /customer-skus/me/{sku}/plate-keep: the last day the plates of the customer's own SKU are kept;
// a remake after it is charged to them. A day only, never a cost. May be in the past.

/** `yyyy-MM-dd` (LocalDate). */
const localDate = z.string().regex(/^\d{4}-\d{2}-\d{2}$/);

export const plateKeepDtoSchema = z.object({
  sku: z.string().min(1),
  keepUntil: localDate,
});

export type PlateKeep = z.infer<typeof plateKeepDtoSchema>;
