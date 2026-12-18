import { z } from "zod";

/**
 * One print choice of a template (FE-02 §A1, BE `PrintOption`): a print method on a layout, with the rules the studio
 * needs - the colour limit, the white rules, the tone rule - and what the customer reads on its card. Only the fields
 * the storefront uses are listed (zod drops the rest: `sources`, the frame and margins until SF-7). The BE omits null
 * fields, so every optional one is `.nullish()`; enums it may extend stay strings.
 */
export const printOptionSchema = z.object({
  methodCode: z.string().min(1),
  methodName: z.string().min(1),
  customerNote: z.string().nullish(),
  /** `ONE_SIDE` · `TWO_SIDES` · `FULL_WRAP`. */
  printLayout: z.string().min(1),
  /** `SPOT` · `PROCESS` (no spot inks) · `PROCESS_SPOT`. */
  inkMode: z.string().min(1),
  maxColours: z.number().int().positive(),
  whiteInk: z.boolean(),
  whiteCounts: z.boolean(),
  whiteUnderbase: z.boolean(),
  /** `SOLID` · `TINT` · `PHOTO`: a continuous image is valid with PHOTO only. */
  toneMode: z.string().min(1),
  specialInks: z.boolean(),
  /** `BLOCK` · `REVIEW`. */
  overLimitPolicy: z.string().min(1),
  /** Pieces; null when not declared. A warning on quotes, never a refusal. */
  minOrderQuantity: z.number().int().nullish(),
  /** Working days; said as "khoảng", never turned into a date. */
  leadTimeDays: z.number().int().nullish(),
  /** `FLAT_DEVELOPED` (a tapered cup's wall laid flat) or `RECT_MEDIAN`: the print file's page of a tapered cup. */
  taperedCupArtwork: z.string().nullish(),
  /** FE-02 §A6: the print file's BleedBox reaches this far past the TrimBox on every side; 0 = none. */
  bleedMm: z.number().nonnegative().nullish(),
  /** SF-7: the print frame of a one / two-sided cup (height null = the whole band), the seam of a full wrap. */
  frameWidthMm: z.number().positive().nullish(),
  frameHeightMm: z.number().positive().nullish(),
  seamMode: z.string().nullish(),
  seamGapMm: z.number().nonnegative().nullish(),
  /** SF-7: the safe margins inside the print area; 0 = none. */
  safeTopMm: z.number().nonnegative().nullish(),
  safeBottomMm: z.number().nonnegative().nullish(),
  safeSideMm: z.number().nonnegative().nullish(),
});
export type PrintOption = z.infer<typeof printOptionSchema>;

/** The print choice a design or a create names: the method's code and the layout. */
export type PrintChoice = { methodCode: string; layout: string };

/** The option of `options` that is `choice`, if the template still offers it. */
export const optionOf = (
  options: readonly PrintOption[],
  choice: PrintChoice | null | undefined,
) =>
  choice
    ? options.find(
        (option) => option.methodCode === choice.methodCode && option.printLayout === choice.layout,
      )
    : undefined;
