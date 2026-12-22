import { z } from "zod";

/**
 * What the public content pages read from the back end without a session (HOP-DONG-API-B §B7). A field the contract
 * lets the BE leave out is optional and a blank one counts as absent: a missing field hides its row; a failed call or
 * a body that does not parse is said in the block (SO-DO-TRANG.md §4.3). Unknown fields pass.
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
 * `GET /public/seller` (B7a): the seller a contract, a quote and an invoice name (BE `stockflow.seller.*`). The first
 * five fields are always sent (the BE answers 503 SELLER_PROFILE_UNAVAILABLE otherwise), the rest are left out of the
 * JSON when blank. All are read leniently here anyway: the legal block shows only once `legalName` is set.
 */
export const sellerProfileDtoSchema = z.object({
  legalName: optionalText,
  taxCode: optionalText,
  address: optionalText,
  representative: optionalText,
  representativeTitle: optionalText,
  phone: optionalText,
  email: optionalText,
  website: optionalText,
  /** The storefront's support channels (`STOREFRONT_SUPPORT_*`), empty by default. */
  supportHotline: optionalText,
  supportZalo: optionalText,
  supportEmail: optionalText,
});

const optionalNumber = z
  .number()
  .nullish()
  .transform((value) => value ?? null);

/** One cell of the matrix product type x layout a method prints (B7b `offers`). */
export const printOfferDtoSchema = z.object({
  productTypeCode: z.string().min(1),
  /** `ONE_SIDE` · `TWO_SIDES` · `FULL_WRAP`. */
  layout: z.string().min(1),
  /** The cell's own colour limit, or the method's when the cell has none. */
  maxColours: optionalNumber,
});

/**
 * One active print method (BE `product.print_methods`). Staff change these on the print-method screen, so the pages
 * never hard-code a figure. `minOrderQuantity` (pieces) and `leadTimeDays` are what the method declares, shown only:
 * an order is not refused below the minimum and its dates are not counted from the lead time (V20270415000100).
 */
export const printMethodDtoSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  customerNote: optionalText,
  maxColours: optionalNumber,
  whiteInk: z
    .boolean()
    .nullish()
    .transform((value) => value ?? null),
  minOrderQuantity: optionalNumber,
  leadTimeDays: optionalNumber,
  offers: z
    .array(printOfferDtoSchema)
    .nullish()
    .transform((value) => value ?? []),
});

/** One active print product type (BE `product.print_product_types`). */
export const printProductTypeDtoSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  /** `CUP`, `BAG`, ...: the kind of surface printed. */
  shape: optionalText,
  /** Up to four published templates of this type; the variant's name is the size as sold ("12 oz"). */
  templates: z
    .array(z.object({ variantName: optionalText }))
    .nullish()
    .transform((value) => value ?? []),
});

/** `GET /public/print-facts` (B7b): active types and methods, in the configuration's display order. */
export const printFactsDtoSchema = z.object({
  productTypes: z
    .array(printProductTypeDtoSchema)
    .nullish()
    .transform((value) => value ?? []),
  methods: z
    .array(printMethodDtoSchema)
    .nullish()
    .transform((value) => value ?? []),
});
