import { z } from "zod";

import { hexSchema } from "./engine/document/schema";
import { artworkGroupSchema, readable } from "./schemas-artwork";

/** The most parts and colours a template has (BE `TextTemplateRules`). */
export const MAX_PARTS = 40;
const MAX_COLOURS = 6;

const slot = z.number().int().nonnegative();

/**
 * One text of a template (docs 12 §4.13): a run of text in one format. `xMm`, `yMm` are from the template's centre, at
 * its own size: the edge the text is aligned to (its middle when centred), and the middle of its lines, down.
 */
export const textTemplatePartSchema = z.object({
  content: z.string().min(1),
  fontCode: z.string().min(1),
  sizePt: z.number().positive(),
  bold: z.boolean(),
  italic: z.boolean(),
  align: z.enum(["left", "center", "right"]),
  letterSpacingEm: z.number(),
  lineHeight: z.number().positive(),
  slot,
  outline: z.object({ slot, widthMm: z.number().positive() }).nullish(),
  xMm: z.number(),
  yMm: z.number(),
});

/** `colours[i]` is the colour slot `i` was composed in. */
const textTemplateSchema = z
  .object({
    id: z.string().min(1),
    groupId: z.string().min(1),
    name: z.string().min(1),
    colours: z.array(hexSchema).min(1).max(MAX_COLOURS),
    parts: z.array(textTemplatePartSchema).min(1).max(MAX_PARTS),
  })
  .refine(
    ({ colours, parts }) =>
      parts.every((part) => Math.max(part.slot, part.outline?.slot ?? 0) < colours.length),
    "A part names a colour the template does not have",
  );

/** `GET /design-library-texts/studio`: the shown templates in order, and their groups. One it cannot read is left out. */
export const textTemplateListDtoSchema = z.object({
  groups: z.array(artworkGroupSchema),
  items: readable(textTemplateSchema),
});

export type TextTemplatePart = z.infer<typeof textTemplatePartSchema>;
export type TextTemplate = z.infer<typeof textTemplateSchema>;
export type TextTemplateList = z.infer<typeof textTemplateListDtoSchema>;
