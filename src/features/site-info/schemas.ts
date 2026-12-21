import { z } from "zod";

/**
 * What the public content pages read from the back end without a session. The contract (HOP-DONG-API-B) was not
 * written when this was built, so every field is optional and a blank one counts as absent: a missing field hides its
 * row, a failed call or a body that does not parse hides the block (SO-DO-TRANG.md §4.3). Unknown fields pass.
 */

/** A text the BE may send as null, "" or leave out: all three mean "not set". */
const optionalText = z
  .string()
  .nullish()
  .transform((value) => {
    const trimmed = value?.trim();
    return trimmed ? trimmed : null;
  });

/**
 * The seller a contract names (BE `stockflow.seller.*`, application.yml:757-777) plus the optional support channels
 * (hotline, Zalo, support e-mail) the plan asks for. The legal block shows only once `name` is set.
 */
export const sellerProfileDtoSchema = z.object({
  name: optionalText,
  taxCode: optionalText,
  address: optionalText,
  representative: optionalText,
  representativeTitle: optionalText,
  phone: optionalText,
  email: optionalText,
  website: optionalText,
  hotline: optionalText,
  zalo: optionalText,
  supportEmail: optionalText,
});

const optionalNumber = z
  .number()
  .nullish()
  .transform((value) => value ?? null);

/**
 * One print method as the print configuration holds it (BE `product.print_methods`, seeded by
 * V20270410000200 and V20270415000100). Staff change these on the print-method screen, so the page never hard-codes
 * a figure: the minimum order and lead time are indicative, never enforced (V20270415000100:5-7).
 */
export const printMethodDtoSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  maxColours: optionalNumber,
  whiteInk: z
    .boolean()
    .nullish()
    .transform((value) => value ?? null),
  /** Whether white ink counts as one of the method's colours (`white_counts`). */
  whiteCounts: z
    .boolean()
    .nullish()
    .transform((value) => value ?? null),
  /** SOLID: solid areas of colour only; PHOTO: photos and gradients too. */
  toneMode: z
    .string()
    .nullish()
    .transform((value) => value ?? null),
  minLineMm: optionalNumber,
  minTextPt: optionalNumber,
  minReverseLineMm: optionalNumber,
  minReverseTextPt: optionalNumber,
  minOrderQuantity: optionalNumber,
  leadTimeDays: optionalNumber,
});

export const printMaterialDtoSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  /** The note the studio shows the customer for this material (V20270421000100:8-9). */
  customerNote: optionalText,
});

export const printProductTypeDtoSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  materials: z
    .array(printMaterialDtoSchema)
    .nullish()
    .transform((value) => value ?? []),
});

/** One allowed combination of the matrix product type x method x layout (V20270410000200:64-82). */
export const printOptionDtoSchema = z.object({
  productTypeCode: z.string().min(1),
  methodCode: z.string().min(1),
  layout: z.string().min(1),
});

export const printFactsDtoSchema = z.object({
  methods: z
    .array(printMethodDtoSchema)
    .nullish()
    .transform((value) => value ?? []),
  productTypes: z
    .array(printProductTypeDtoSchema)
    .nullish()
    .transform((value) => value ?? []),
  options: z
    .array(printOptionDtoSchema)
    .nullish()
    .transform((value) => value ?? []),
});
