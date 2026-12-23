import { z } from "zod";

import { hexSchema, libraryDrawingSchema, MAX_DRAWING_COLOURS } from "./engine/document/schema";

/** What a drawing of the design library is for (docs 12 §4.13): a repeated background, or an element. */
export const artworkKindSchema = z.enum(["BACKGROUND", "ELEMENT"]);

const artworkGroupSchema = z.object({ id: z.string().min(1), name: z.string() });

/** One drawing as the studio reads it: its outlines, and `colours[i]`, the colour slot `i` was drawn in. */
const artworkItemSchema = libraryDrawingSchema
  .extend({
    id: z.string().min(1),
    groupId: z.string().min(1),
    /** SHA-256 of the outlines, by the BE: the drawing's key in a document's `library`. */
    key: z.string().regex(/^[0-9a-f]{64}$/),
    colours: z.array(hexSchema).min(1).max(MAX_DRAWING_COLOURS),
  })
  .refine(
    ({ colours, shapes }) => shapes.every(({ slot }) => slot < colours.length),
    "A shape names a colour the drawing does not have",
  );

/**
 * `GET /design-library-items/studio?kind=`: the shown drawings in order, and their groups. A drawing this studio cannot
 * read is left out, so one bad file does not cost the customer the whole library.
 */
export const artworkListDtoSchema = z.object({
  groups: z.array(artworkGroupSchema),
  items: z.array(z.unknown()).transform((items) =>
    items.flatMap((item) => {
      const parsed = artworkItemSchema.safeParse(item);
      return parsed.success ? [parsed.data] : [];
    }),
  ),
});

export type ArtworkKind = z.infer<typeof artworkKindSchema>;
export type ArtworkGroup = z.infer<typeof artworkGroupSchema>;
export type ArtworkItem = z.infer<typeof artworkItemSchema>;
export type ArtworkList = z.infer<typeof artworkListDtoSchema>;
