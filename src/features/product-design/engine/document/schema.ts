import { z } from "zod";

import { BASE_SHAPES } from "../artwork/base-shape";
import { INK_AMOUNT } from "../assets/one-ink";
import { isArtPath } from "../artwork/path";
import { printAreaCodeSchema, type PrintAreaCode } from "../template/schema";
import { normalizeGroups } from "./groups";
import { releaseInks } from "./inks";
import { isLegacyPattern, legacyPatternSchema } from "./legacy-pattern";

/**
 * Design document (spec §4.2): what the customer composed on each print area.
 * Placements, sizes and stroke points are millimetres; font size is points; colours are sRGB hex.
 */

/** Serialized-document budget: the backend answers 413 above it (spec §4.2, P3). */
export const MAX_DOCUMENT_BYTES = 1_000_000;
export const MAX_ELEMENTS_PER_SURFACE = 200;

/** How wide a pattern's tile may be (BE `DesignDocumentRules`), and how wide a new one is. */
export const PATTERN_TILE_MM = { min: 15, max: 120, default: 40 } as const;

export type Hex = `#${string}`;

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

/**
 * Most colours a library drawing has, and the longest its paths may be together (docs 12 §4.13, BE
 * `LibraryGeometry`).
 */
export const MAX_DRAWING_COLOURS = 4;
const MAX_DRAWING_PATH_CHARS = 60_000;
/** Units of a drawing's longer side at most: the server refuses to store a design that keeps a longer one. */
const MAX_DRAWING_SIDE = 1000;

const drawingColoursSchema = z.array(hexSchema).min(1).max(MAX_DRAWING_COLOURS);
const outlineSchema = z.object({ color: hexSchema, widthMm: positive });
const baseSchema = z.object({ shape: z.enum(BASE_SHAPES), color: hexSchema });

/** How an image is turned into one ink (`one-ink.ts`). */
const inkSettingShape = {
  amount: z.number().int().min(INK_AMOUNT.min).max(INK_AMOUNT.max),
  /** The light places take the ink instead of the dark ones. */
  inverse: z.boolean(),
  /** Read as a photograph, not as a drawing in flat colours. */
  photo: z.boolean(),
  color: hexSchema,
};

/**
 * The colours an element of a design in one ink had before (`one-ink-design.ts`), which "Nhiều màu" gives back; only
 * the fields of its own type are set. Kept on the element, so a copy of it has them too.
 */
export const colouredSchema = z.object({
  color: hexSchema.optional(),
  outline: hexSchema.optional(),
  /** One a stroke, in order. */
  strokes: z.array(hexSchema).optional(),
  colors: drawingColoursSchema.optional(),
  base: hexSchema.optional(),
  /** How an image in its own colours printed (`ImageElement.tone`, `inks`). */
  tone: z.enum(IMAGE_TONES).optional(),
  inks: z.array(hexSchema).optional(),
  /** An image that was in one ink by itself. */
  oneInk: z.object(inkSettingShape).optional(),
  /**
   * Taken away, because one ink on a stock that is not white cannot show it; `shown`: the whole shape, which is hidden
   * meanwhile.
   */
  gone: z
    .object({
      outline: outlineSchema.optional(),
      base: baseSchema.optional(),
      shown: z.literal(true).optional(),
    })
    .optional(),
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
  coloured: colouredSchema.optional(),
};

/**
 * "1 màu": the image printed with one ink. `assetId` is then a picture made from `source`, the file the customer
 * placed, which "Nhiều màu" brings back; the settings are kept so that the slider goes on from where it was left.
 */
export const oneInkSchema = z.object({
  source: z.object({
    assetId: z.string().min(1),
    naturalWidthPx: z.number().int().positive(),
    naturalHeightPx: z.number().int().positive(),
  }),
  ...inkSettingShape,
  /** The settings `assetId` was made with (`oneInkKey`): any other, and the picture is still to be made. */
  made: z.string().optional(),
});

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
  oneInk: oneInkSchema.optional(),
});

export const textElementSchema = z.object({
  ...elementBaseShape,
  type: z.literal("text"),
  /** The texts a template placed together, moved as one (docs 12 BR-28, `groups.ts`); each prints on its own. */
  groupId: z.string().min(1).max(64).optional(),
  content: z.string(),
  fontCode: z.string().min(1),
  sizePt: positive,
  color: hexSchema,
  align: z.enum(["left", "center", "right"]),
  bold: z.boolean(),
  italic: z.boolean(),
  letterSpacingEm: z.number(),
  lineHeight: positive,
  outline: outlineSchema.optional(),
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

const drawingSideSchema = positive.max(MAX_DRAWING_SIDE);
const libraryKeySchema = z.string().regex(/^[0-9a-f]{64}$/, "Expected a library key");

/**
 * One drawing of the design library as the document keeps it (docs 12 §4.13): a copy of its outlines, so the design
 * never changes when the library does. `width × height` is its box in its own units; a shape is filled with the colour
 * at `slot` by its fill rule; `d` is the backend's canonical path (`parseArtPath`).
 */
export const libraryDrawingSchema = z.object({
  name: z.string(),
  width: drawingSideSchema,
  height: drawingSideSchema,
  shapes: z
    .array(
      z.object({
        slot: z
          .number()
          .int()
          .min(0)
          .max(MAX_DRAWING_COLOURS - 1),
        rule: z.enum(["nonzero", "evenodd"]),
        d: z.string().refine(isArtPath, "Expected a library path"),
      }),
    )
    .min(1)
    .refine(
      (shapes) => shapes.reduce((sum, { d }) => sum + d.length, 0) <= MAX_DRAWING_PATH_CHARS,
      "The drawing is too detailed",
    ),
});

/** A drawing of the design library, recoloured (`colors[i]` fills slot `i`), on a plain base when `base` is set. */
export const shapeElementSchema = z.object({
  ...elementBaseShape,
  type: z.literal("shape"),
  /** Key in the document's `library`. */
  drawing: libraryKeySchema,
  colors: drawingColoursSchema,
  widthMm: positive,
  heightMm: positive,
  flipX: z.boolean(),
  flipY: z.boolean(),
  base: baseSchema.optional(),
});

export const elementSchema = z.discriminatedUnion("type", [
  imageElementSchema,
  textElementSchema,
  drawingElementSchema,
  shapeElementSchema,
]);

export const backgroundSchema = z.discriminatedUnion("kind", [
  z.object({ kind: z.literal("none") }),
  z.object({ kind: z.literal("color"), color: hexSchema }),
  /** A library drawing repeated, `scale` mm wide, over the whole surface; nothing is printed between its motifs. */
  z.object({
    kind: z.literal("pattern"),
    /** Key in the document's `library`. */
    drawing: libraryKeySchema,
    colors: drawingColoursSchema,
    scale: z.number().min(PATTERN_TILE_MM.min).max(PATTERN_TILE_MM.max),
    rotationDeg: z.number(),
  }),
]);

export const surfaceContentSchema = z.object({
  background: backgroundSchema,
  /**
   * The ground this face of a design in one ink had. The customer who changed the one made of it (`now`) keeps
   * theirs.
   */
  colouredGround: z
    .object({ was: backgroundSchema, now: z.enum(["none", "color", "pattern"]) })
    .optional(),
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

/** How many colours a drawing takes: its slots run from 0 without a gap. */
export const slotCount = (drawing: LibraryDrawing): number =>
  1 + Math.max(...drawing.shapes.map((shape) => shape.slot));

/** A surface as stored: it may still have one of the removed patterns. */
const storedSurfaceSchema = surfaceContentSchema.extend({
  background: z.union([backgroundSchema, legacyPatternSchema]),
});

/**
 * v1: no print method chosen, no `print` block, colours free (saved, never submitted). v2 (FE-02 §A4): a `print`
 * block, every colour one of its inks. The BE refuses a v1 with a block and a v2 without one. A removed pattern is read
 * as no background, and the inks only it used go with it.
 */
export const designDocumentSchema = z
  .object({
    schemaVersion: z.union([z.literal(1), z.literal(2)]),
    templateCode: z.string().min(1),
    sku: z.string().min(1),
    print: printBlockSchema.optional(),
    /** The library drawings the design uses, by their key (BE: SHA-256 of the outlines). */
    library: z.record(libraryKeySchema, libraryDrawingSchema).optional(),
    /** The whole design is printed in this one ink: whatever it prints is in it, or bare. */
    oneInk: z
      .object({
        color: hexSchema,
        /** The ink list the design had, names and references with it. */
        inks: z.array(inkSchema).max(MAX_INKS).optional(),
      })
      .optional(),
    surfaces: z.partialRecord(printAreaCodeSchema, storedSurfaceSchema),
  })
  .superRefine((doc, ctx) => {
    // As the BE: every use names a drawing the document holds, with one colour per slot, hidden or not, v1 or v2.
    const check = (use: { drawing: string; colors: readonly string[] }, path: PropertyKey[]) => {
      const drawing = doc.library?.[use.drawing];
      if (!drawing) ctx.addIssue({ code: "custom", path, message: "Unknown library drawing" });
      else if (use.colors.length !== slotCount(drawing))
        ctx.addIssue({ code: "custom", path, message: "Expected one colour per slot" });
    };
    for (const [code, surface] of Object.entries(doc.surfaces)) {
      const background = surface?.background;
      if (background?.kind === "pattern" && !isLegacyPattern(background))
        check(background, ["surfaces", code, "background"]);
      surface?.elements.forEach((el, i) => {
        if (el.type === "shape") check(el, ["surfaces", code, "elements", i]);
      });
    }
  })
  .transform(({ surfaces: stored, ...doc }) => {
    const surfaces: Partial<Record<PrintAreaCode, SurfaceContent>> = {};
    const gone: string[] = [];
    for (const [code, surface] of Object.entries(stored) as [
      PrintAreaCode,
      z.infer<typeof storedSurfaceSchema> | undefined,
    ][]) {
      if (!surface) continue;
      const { background } = surface;
      if (isLegacyPattern(background)) gone.push(...background.colors);
      surfaces[code] = {
        ...surface,
        background: isLegacyPattern(background) ? { kind: "none" } : background,
        elements: normalizeGroups(surface.elements),
      };
    }
    return releaseInks({ ...doc, surfaces }, gone);
  });

export type Placement = z.infer<typeof placementSchema>;
export type ImageElement = z.infer<typeof imageElementSchema>;
export type OneInk = z.infer<typeof oneInkSchema>;
/** `OneInk` without the files: what the customer chose. */
export type OneInkSetting = Omit<OneInk, "source" | "made">;
export type TextElement = z.infer<typeof textElementSchema>;
export type Stroke = z.infer<typeof strokeSchema>;
export type DrawingElement = z.infer<typeof drawingElementSchema>;
export type ShapeElement = z.infer<typeof shapeElementSchema>;
export type LibraryDrawing = z.infer<typeof libraryDrawingSchema>;
export type DesignLibrary = Record<string, LibraryDrawing>;
export type DesignElement = z.infer<typeof elementSchema>;
export type Background = z.infer<typeof backgroundSchema>;
export type SurfaceContent = z.infer<typeof surfaceContentSchema>;
export type Coloured = z.infer<typeof colouredSchema>;
export type DesignDocument = {
  schemaVersion: 1 | 2;
  templateCode: string;
  sku: string;
  print?: PrintBlock | undefined;
  library?: DesignLibrary | undefined;
  oneInk?: { color: Hex; inks?: Ink[] | undefined } | undefined;
  surfaces: Partial<Record<PrintAreaCode, SurfaceContent>>;
};
export type Ink = z.infer<typeof inkSchema>;
export type PrintBlock = z.infer<typeof printBlockSchema>;
