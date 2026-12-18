import { z } from "zod";

import { printAreaCodeSchema } from "../template/schema";

/**
 * Design document (spec §4.2): what the customer composed on each print area.
 * Placements, sizes and stroke points are millimetres; font size is points; colours are sRGB hex.
 */

/** Serialized-document budget: the backend answers 413 above it (spec §4.2, P3). */
export const MAX_DOCUMENT_BYTES = 1_000_000;
export const MAX_ELEMENTS_PER_SURFACE = 200;

export const PATTERN_IDS = ["dots", "stripes", "checker", "waves", "grid", "chevron"] as const;

export type Hex = `#${string}`;
export type PatternId = (typeof PATTERN_IDS)[number];

/** Document v2 (FE-02 §A4): how an image prints. */
export const IMAGE_TONES = ["flat", "continuous", "unsure"] as const;
export type ImageTone = (typeof IMAGE_TONES)[number];

/** `#RRGGBB` in either case; stored upper-case so equal colours compare equal. */
export const hexSchema = z
  .string()
  .regex(/^#[0-9a-f]{6}$/i, "Expected a #RRGGBB colour")
  .transform((value): Hex => `#${value.slice(1).toUpperCase()}`);

const positive = z.number().positive();

/** Where an element sits on its surface, in the surface's own (u, v) mm frame (spec §4.3). */
export const placementSchema = z.object({
  u: z.number(),
  v: z.number(),
  rotationDeg: z.number(),
  scale: positive,
});

const elementBaseShape = {
  id: z.string().min(1),
  name: z.string(),
  hidden: z.boolean(),
  locked: z.boolean(),
  opacity: z.number().min(0).max(1),
  placement: placementSchema,
  /** Cup only: follow the circumference instead of staying a flat quad. */
  wrap: z.boolean().optional(),
};

export const imageElementSchema = z.object({
  ...elementBaseShape,
  type: z.literal("image"),
  assetId: z.string().min(1),
  /** Stored so DPI can be computed without loading the asset. */
  naturalWidthPx: z.number().int().positive(),
  naturalHeightPx: z.number().int().positive(),
  widthMm: positive,
  heightMm: positive,
  flipX: z.boolean(),
  flipY: z.boolean(),
  /**
   * Document v2 (FE-02 §A4): how the image prints - `flat` (solid inks), `continuous` (a photo, tones blend) or
   * `unsure` - and the inks of `print.inks` it uses. The server wants both on every image of a v2 document, hidden
   * ones included; `normalizeInks` fills them in.
   */
  tone: z.enum(IMAGE_TONES).optional(),
  inks: z.array(hexSchema).optional(),
});

export const textElementSchema = z.object({
  ...elementBaseShape,
  type: z.literal("text"),
  content: z.string(),
  fontCode: z.string().min(1),
  sizePt: positive,
  color: hexSchema,
  align: z.enum(["left", "center", "right"]),
  bold: z.boolean(),
  italic: z.boolean(),
  letterSpacingEm: z.number(),
  lineHeight: positive,
  outline: z.object({ color: hexSchema, widthMm: positive }).optional(),
});

/** Points are `[x, y, pressure]` in mm in the drawing's local frame. */
export const strokeSchema = z.object({
  mode: z.enum(["draw", "erase"]),
  color: hexSchema,
  sizeMm: positive,
  points: z.array(z.tuple([z.number(), z.number(), z.number().min(0).max(1)])),
});

/** An erase stroke only affects its own drawing element, never the logo or background below. */
export const drawingElementSchema = z.object({
  ...elementBaseShape,
  type: z.literal("drawing"),
  strokes: z.array(strokeSchema),
});

export const elementSchema = z.discriminatedUnion("type", [
  imageElementSchema,
  textElementSchema,
  drawingElementSchema,
]);

export const backgroundSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("none") }),
  z.object({ kind: z.literal("color"), color: hexSchema }),
  z.object({
    kind: z.literal("pattern"),
    patternId: z.enum(PATTERN_IDS),
    colors: z.tuple([hexSchema, hexSchema]),
    scale: positive,
    rotationDeg: z.number(),
  }),
]);

export const surfaceContentSchema = z.object({
  background: backgroundSchema,
  /** Array order is z-order: the last element is on top. */
  elements: z.array(elementSchema).max(MAX_ELEMENTS_PER_SURFACE),
});

/** FE-02 §A4 (BE `DesignDocumentRules`): at most 32 inks, a name ≤ 100, a reference ≤ 50 characters. */
export const MAX_INKS = 32;
export const MAX_INK_NAME = 100;
export const MAX_INK_REF = 50;

/**
 * One ink of the list (plan §4.2 "Màu in"): its colour, what the customer calls it, the reference to match, and
 * whether it is white, a spot colour or a special ink (metallic, fluorescent). Every colour a v2 document sets is one.
 */
export const inkSchema = z.object({
  hex: hexSchema,
  name: z.string().max(MAX_INK_NAME).optional(),
  ref: z.string().max(MAX_INK_REF).optional(),
  white: z.boolean().optional(),
  spot: z.boolean().optional(),
  special: z.boolean().optional(),
});

/** Document v2's print block: the chosen print method and layout, the white underbase, the ink list. */
export const printBlockSchema = z.object({
  methodCode: z.string().min(1),
  layout: z.string().min(1),
  underbase: z.boolean(),
  inks: z.array(inkSchema).max(MAX_INKS),
});

/**
 * v1: no print method chosen, no `print` block, colours free (saved, never submitted). v2 (FE-02 §A4): a `print`
 * block, every colour one of its inks. The BE refuses a v1 with a block and a v2 without one.
 */
export const designDocumentSchema = z.object({
  schemaVersion: z.union([z.literal(1), z.literal(2)]),
  templateCode: z.string().min(1),
  sku: z.string().min(1),
  print: printBlockSchema.optional(),
  surfaces: z.partialRecord(printAreaCodeSchema, surfaceContentSchema),
});

export type Placement = z.infer<typeof placementSchema>;
export type ImageElement = z.infer<typeof imageElementSchema>;
export type TextElement = z.infer<typeof textElementSchema>;
export type Stroke = z.infer<typeof strokeSchema>;
export type DrawingElement = z.infer<typeof drawingElementSchema>;
export type DesignElement = z.infer<typeof elementSchema>;
export type Background = z.infer<typeof backgroundSchema>;
export type SurfaceContent = z.infer<typeof surfaceContentSchema>;
export type DesignDocument = z.infer<typeof designDocumentSchema>;
export type Ink = z.infer<typeof inkSchema>;
export type PrintBlock = z.infer<typeof printBlockSchema>;
