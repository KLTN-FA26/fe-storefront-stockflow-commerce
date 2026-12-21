import { z } from "zod";

import { cupSector, isCylindricalCup } from "../surfaces/cup";

/**
 * Customization template: mirrors `product.customization_templates` + `print_areas` (spec §4.1).
 * All lengths are millimetres.
 */

/** Black ink, the first swatch of the colour fields. */
export const BLACK_INK = "#000000";

export const printAreaCodeSchema = z.enum(["BODY", "FRONT", "BACK", "LEFT", "RIGHT"]);

const lengthMm = z.number().positive();
const offsetMm = z.number().nonnegative();

export const cupModelSchema = z.object({
  kind: z.literal("parametric-cup"),
  topDiameterMm: lengthMm,
  bottomDiameterMm: lengthMm,
  heightMm: lengthMm,
  rimMm: offsetMm,
  bandTopOffsetMm: offsetMm,
  bandBottomOffsetMm: offsetMm,
  // kltn-docs 01 §4.10: the code the `.glb` names on its print meshes (`stock:<code>`). Which codes exist is data, the
  // BE's print materials (product owner, 2026-12-20): any code is read, its facts come in the template's `stock`.
  material: z.string().min(1),
});

export const bagModelSchema = z.object({
  kind: z.literal("parametric-bag"),
  widthMm: lengthMm,
  gussetMm: lengthMm,
  heightMm: lengthMm,
  // kltn-docs 01 §4.10 (2026-12-03): the top fold and the band along the base are measured on the `.glb`, like a cup's
  // bands; a template saved before then has no bottom margin (0). A handle is only a shape in the file, not a figure:
  // an old template's `handle` is dropped by the parse.
  topFoldMm: offsetMm,
  bottomMarginMm: offsetMm.default(0),
  material: z.string().min(1),
});

/** glTF port: accepted by the contract but not enabled in v1. */
export const gltfModelSchema = z.object({
  kind: z.literal("gltf"),
  url: z.string().min(1),
  surfaces: z.array(z.object({ printAreaCode: z.string().min(1), meshName: z.string().min(1) })),
});

export const productModelSchema = z.discriminatedUnion("kind", [
  cupModelSchema,
  bagModelSchema,
  gltfModelSchema,
]);

/**
 * `shape_json`: a cup's sector keeps a copy of the band derived in §4.3. No glue flap, safe margin or
 * bleed: the template says where the artwork sits, the producer adds the rest (BE contract 2026-12-01).
 */
const printAreaShapeSchema = z.discriminatedUnion("type", [
  z.object({ type: z.literal("rect") }),
  z.object({
    type: z.literal("annular-sector"),
    innerRadiusMm: lengthMm,
    outerRadiusMm: lengthMm,
    sweepRad: z.number().positive(),
  }),
]);

export const printAreaSchema = z.object({
  code: printAreaCodeSchema,
  name: z.string().min(1),
  /** Bounding box on the 2D template (BE columns), informational for the engine. */
  xMm: z.number(),
  yMm: z.number(),
  widthMm: lengthMm,
  heightMm: lengthMm,
  shape: printAreaShapeSchema,
  uvMapping: z.object({ meshPart: z.string().min(1) }),
});

/** Allowed drift between a sector's `shape_json` copy and the geometry derived from the model. */
const SECTOR_RADIUS_TOLERANCE_MM = 0.1;
const SECTOR_SWEEP_TOLERANCE_RAD = 0.001;

function shapeMatchesCup(shape: PrintArea["shape"], model: CupModel): boolean {
  if (isCylindricalCup(model)) return shape.type === "rect";
  if (shape.type !== "annular-sector") return false;

  const sector = cupSector(model);
  const near = (a: number, b: number, tolerance: number) => Math.abs(a - b) <= tolerance;
  return (
    near(shape.innerRadiusMm, sector.trimInnerMm, SECTOR_RADIUS_TOLERANCE_MM) &&
    near(shape.outerRadiusMm, sector.trimOuterMm, SECTOR_RADIUS_TOLERANCE_MM) &&
    near(shape.sweepRad, sector.sweepRad, SECTOR_SWEEP_TOLERANCE_RAD)
  );
}

/**
 * What the model is made of, from the BE's print materials (product owner, 2026-12-20): the two rules that depend on a
 * material read its `tone`, never its code. WHITE: white is the stock, white artwork is no ink; DARK: a light colour
 * barely shows, the studio warns; OTHER: neither. A tone this studio does not know reads as OTHER.
 */
export const stockSchema = z.object({
  code: z.string().min(1),
  name: z.string().min(1),
  tone: z.enum(["WHITE", "DARK", "OTHER"]).catch("OTHER"),
  customerNote: z.string().min(1).nullish(),
});

export const customizationTemplateSchema = z
  .object({
    templateId: z.string().min(1),
    code: z.string().min(1),
    name: z.string().min(1),
    /** The template hangs off the variant (BE decision D5). */
    sku: z.string().min(1),
    minDpi: z.number().positive(),
    allowedFileFormats: z.array(z.string().min(1)),
    maxFileSizeMb: z.number().positive(),
    /** `null` = every font in the FE registry. */
    allowedFontCodes: z.array(z.string().min(1)).nullable(),
    model: productModelSchema,
    printAreas: z.array(printAreaSchema).min(1),
    /** Absent on a template frozen before print materials were data: no base, no note. */
    stock: stockSchema.optional(),
  })
  // Spec §4.1: a cup's print shapes must agree with its parametric sector; bag faces are rects.
  .superRefine((template, ctx) => {
    const { model } = template;
    template.printAreas.forEach((area, i) => {
      const path = ["printAreas", i, "shape"];
      if (model.kind === "parametric-cup" && !shapeMatchesCup(area.shape, model)) {
        ctx.addIssue({
          code: "custom",
          path,
          message: `Print area ${area.code} does not match the cup geometry`,
        });
      }
      if (model.kind === "parametric-bag" && area.shape.type !== "rect") {
        ctx.addIssue({ code: "custom", path, message: `Print area ${area.code} must be a rect` });
      }
    });
  });

export type PrintAreaCode = z.infer<typeof printAreaCodeSchema>;
export type CupModel = z.infer<typeof cupModelSchema>;
export type BagModel = z.infer<typeof bagModelSchema>;
export type ProductModel = z.infer<typeof productModelSchema>;
export type PrintArea = z.infer<typeof printAreaSchema>;
export type CustomizationTemplate = z.infer<typeof customizationTemplateSchema>;
export type MaterialKind = CupModel["material"] | BagModel["material"];
export type Stock = z.infer<typeof stockSchema>;

/** White is the stock: white artwork is no ink there (BE `PrintColours`). */
export const isWhiteStock = (template: Pick<CustomizationTemplate, "stock">) =>
  template.stock?.tone === "WHITE";

/** A light colour barely shows on the stock: the studio warns. */
export const isDarkStock = (template: Pick<CustomizationTemplate, "stock">) =>
  template.stock?.tone === "DARK";
