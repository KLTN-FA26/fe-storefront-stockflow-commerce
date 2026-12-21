import { z } from "zod";

import { beId } from "@/lib/validation/primitives";

import { printAreaSchema, productModelSchema, stockSchema } from "./engine/template/schema";
import { printOptionSchema } from "./print-option-schema";

// What the BE sends of a print configuration (`origin/develop` 85e6036a): there is no
// "print-config" object. A variant's templates come from `GET /catalog/variants/{slug}/customization`
// (`CatalogCustomizationResponse`), and the template of one design from `GET /designs/{id}/template`
// (the same template JSON, `active` added, and, since BE-11, `designable` and `hasCartonSpec`).
// `print-config-mappers.ts` builds the domain `PrintConfig` from them.

/**
 * One template, as both reads send it. `allowedFontCodes` is left out when null; `printColor` is gone (FE-02 §5: the
 * colour limit comes from the chosen print option);
 * `model3d` is left out when the template has no `.glb` (it is read as `unknown` here: an invalid
 * one must never fail the template, see `print-config-schemas.ts`). `model` and `printAreas` are
 * the engine's own schemas: the BE sends exactly their fields.
 */
export const templateDtoSchema = z.object({
  templateId: z.string().min(1),
  code: z.string().min(1),
  name: z.string().min(1),
  sku: z.string().min(1),
  minDpi: z.number().positive(),
  allowedFileFormats: z.array(z.string().min(1)),
  maxFileSizeMb: z.number().positive(),
  allowedFontCodes: z.array(z.string().min(1)).nullish(),
  model: productModelSchema,
  printAreas: z.array(printAreaSchema).min(1),
  /** The customization read (A-2) and, since BE-11, the design's template read. */
  hasCartonSpec: z.boolean().optional(),
  /** Only the design's template read has it. */
  active: z.boolean().optional(),
  /**
   * The design's template read (BE-11): the variant still takes a submission, by the rule the
   * submission's preflight uses (`false` exactly when it would fail with VARIANT_UNAVAILABLE).
   */
  designable: z.boolean().optional(),
  model3d: z.unknown().optional(),
  /** What the model is made of (the BE's print materials); absent on a template frozen before they were data. */
  material: stockSchema.nullish(),
  /**
   * FE-02 §A1: the customization read's print choices (method × layout); none = no print method yet, the design
   * cannot be submitted. The design's template read sends none: its caller takes them from the customization.
   */
  printOptions: z.array(printOptionSchema).default([]),
});
export type TemplateDto = z.infer<typeof templateDtoSchema>;

/**
 * `GET /catalog/variants/{slug}/customization`. A template is read in full only once it is chosen by
 * SKU (`templateDtoSchema`): one that cannot be read must not hide the product's other variants, so
 * the list holds just what choosing needs, and keeps the rest as it came.
 */
export const customizationDtoSchema = z.object({
  productId: beId(),
  kind: z.string().nullish(),
  templates: z.array(
    z.looseObject({
      code: z.string().min(1),
      sku: z.string().min(1),
      hasCartonSpec: z.boolean().optional(),
    }),
  ),
  /** The variant page's title ("Product · variant"): the default design name (F-7) needs no second call. */
  productTitle: z.string().nullish(),
});
export type CustomizationDto = z.infer<typeof customizationDtoSchema>;

/** `GET /catalog/variants/{slug}`, as far as the Sales chat needs it: the variant's id (BE `CatalogVariantResponse`). */
export const variantIdDtoSchema = z.object({ variantId: beId() });
