import { z } from "zod";

import { FLOW_TEXT } from "@/constants/product-design-quote-request-input-schemas-text";

import { beId } from "@/lib/validation/primitives";

import { whenAlreadyAskedSchema } from "./quote-options-schemas";
import {
  checkDesiredDates,
  desiredDatesFormFields,
  desiredDatesOf,
  desiredBatchCountSchema,
  desiredDeliveryDatesSchema,
} from "./quote-request-dates";
import {
  CARTONS_RANGE,
  cartonsSchema,
  desiredDeliveryDateSchema,
  PICK_ONE,
} from "./quote-request-response-schemas";
import { MAX_PROJECT_QUOTE_LINES } from "./quote-request-rules";

/**
 * The lines of a project request, each design named once, one shared date: what
 * `POST /design-projects/{id}/quote-request-lines` adds and what `.../quote-requests` keeps.
 */
export const projectQuoteRequestInputSchema = z.object({
  deliveryAddressId: beId().optional(),
  lines: z
    .array(
      z.object({
        designId: beId(),
        cartons: cartonsSchema,
        whenAlreadyAsked: whenAlreadyAskedSchema.optional(),
      }),
    )
    .min(1, PICK_ONE)
    .max(MAX_PROJECT_QUOTE_LINES, FLOW_TEXT.quoteRequestInputSchemasText1(MAX_PROJECT_QUOTE_LINES))
    .refine(
      (lines) => new Set(lines.map((line) => line.designId)).size === lines.length,
      FLOW_TEXT.quoteRequestInputSchemasText2,
    ),
  desiredDeliveryDate: desiredDeliveryDateSchema.optional(),
  /** Kế hoạch 2 §C: several dates suggested, sorted; the first is `desiredDeliveryDate`. */
  desiredDeliveryDates: desiredDeliveryDatesSchema.optional(),
  /** HOP-DONG-API 18/12 §10: how many deliveries the customer wants; with 2+ dates the BE takes their count. */
  desiredBatchCount: desiredBatchCountSchema.optional(),
  /**
   * Flow audit §4.3: `MERGE` asks Sales to add the lines to the live quote `quoteId`, at the
   * `quoteVersion` read from quote-options (a stale one answers 409 QUOTE_MERGE_TARGET_CHANGED).
   * Absent: the project's request of the address, as before.
   */
  destination: z
    .object({
      kind: z.literal("MERGE"),
      quoteId: beId(),
      quoteVersion: z.number().int().nonnegative(),
    })
    .optional(),
  /** The chat the ask was made from, so its card lands there. */
  conversationId: beId().optional(),
});

/* ── Forms: the text a customer types, turned into the input above ─────── */

/** "120" → 120; blank, a fraction or a sign is refused in words. */
export const cartonsText = z
  .string()
  .trim()
  .min(1, { error: FLOW_TEXT.quoteRequestInputSchemasText3, abort: true })
  .regex(/^\d+$/, FLOW_TEXT.quoteRequestInputSchemasText4)
  .transform(Number)
  .pipe(cartonsSchema);

/** A date input's value: blank is no date. */
export const dateText = z
  .string()
  .trim()
  .transform((value) => (value === "" ? undefined : value))
  .pipe(desiredDeliveryDateSchema.optional());

/**
 * "Thêm vào yêu cầu báo giá của dự án" on one design (its card, the studio). Every field is checked
 * in one pass, so a wrong date shows next to a wrong number of cartons.
 */
export const quoteRequestFormSchema = z
  .object({ cartons: z.string(), ...desiredDatesFormFields })
  .superRefine((value, ctx) => {
    const cartons = cartonsText.safeParse(value.cartons);
    if (!cartons.success) {
      ctx.addIssue({
        code: "custom",
        path: ["cartons"],
        message: cartons.error.issues[0]?.message ?? CARTONS_RANGE,
      });
    }
    checkDesiredDates(value, ctx);
  })
  .transform((value) => ({ cartons: Number(value.cartons.trim()), ...desiredDatesOf(value) }));

/**
 * The project dialog: one row per design offered (`chosen`, its cartons) and one date. Only the
 * chosen rows are checked and sent, in the order shown; the issue of a row is on that row.
 */
export const projectQuoteFormSchema = z
  .object({
    lines: z.array(z.object({ designId: beId(), chosen: z.boolean(), cartons: z.string() })),
    ...desiredDatesFormFields,
  })
  .superRefine((value, ctx) => {
    const chosen = value.lines.filter((line) => line.chosen).length;
    if (chosen === 0) {
      ctx.addIssue({ code: "custom", path: ["lines"], message: PICK_ONE });
    } else if (chosen > MAX_PROJECT_QUOTE_LINES) {
      ctx.addIssue({
        code: "custom",
        path: ["lines"],
        message: FLOW_TEXT.quoteRequestInputSchemasText5(MAX_PROJECT_QUOTE_LINES),
      });
    }
    value.lines.forEach((line, index) => {
      if (!line.chosen) return;
      const cartons = cartonsText.safeParse(line.cartons);
      if (!cartons.success) {
        ctx.addIssue({
          code: "custom",
          path: ["lines", index, "cartons"],
          message: cartons.error.issues[0]?.message ?? CARTONS_RANGE,
        });
      }
    });
    checkDesiredDates(value, ctx);
  })
  .transform((value) => ({
    lines: value.lines
      .filter((line) => line.chosen)
      .map((line) => ({ designId: line.designId, cartons: Number(line.cartons.trim()) })),
    ...desiredDatesOf(value),
  }));

/**
 * What is typed so far, read as an add's lines: the chosen rows whose cartons read. The dialog asks
 * "Đổi hay cộng thêm" about a design already asked as soon as it is picked, not after "Gửi" (UX
 * round 3, K5); the lines have the shape the submit sends, so a refusal's conflicts match them.
 */
export function draftQuoteLines(
  rows: ReadonlyArray<{
    designId: string;
    chosen?: boolean | undefined;
    cartons?: string | undefined;
  }>,
): Array<{ designId: string; cartons: number }> {
  return rows.flatMap((row) => {
    if (row.chosen === false) return [];
    const cartons = cartonsText.safeParse(row.cartons ?? "");
    return cartons.success ? [{ designId: row.designId, cartons: cartons.data }] : [];
  });
}
