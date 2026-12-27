import { z } from "zod";

import { hexSchema, libraryDrawingSchema } from "./engine/document/schema";
import { readable } from "./schemas-artwork";

const keySchema = z.string().regex(/^[0-9a-f]{64}$/);

/** What a colour of a drawing or a line of words is: a role of the sample's palette, or the stock left bare. */
export const inkSchema = z.enum(["A", "B", "C", "D", "PAPER"]);

/** The typefaces a sample's name may be set in (`FACES`). */
export const sampleFaceSchema = z.enum([
  "sans",
  "block",
  "slab",
  "narrow",
  "elegant",
  "bookish",
  "friendly",
  "round",
  "brush",
  "script",
]);

/** The room for words in a drawing, in shares of its width: `bulge` 2 is an ellipse, more is squarer. */
const roomSchema = z.object({
  width: z.number().positive(),
  height: z.number().positive(),
  bulge: z.number().positive(),
});

const pieceSchema = z.object({
  role: z.enum(["GROUND", "FRAME", "RING", "STAND", "BAND", "SAY"]),
  name: z.string().min(1),
  inks: z.array(inkSchema).min(1),
  drawingKey: keySchema,
  width: z.number().positive(),
  height: z.number().positive(),
  room: roomSchema.nullish(),
});

const place = z.number().int().nonnegative().nullish();

/** A sample as the studio reads it (docs 12 §4.13): what it is made of and how it is laid out, without the outlines. */
export const sampleDtoSchema = z
  .object({
    id: z.string().min(1),
    name: z.string().min(1),
    layout: z.enum(["LABEL", "RING", "STAND", "BAND", "WORDS"]),
    placements: z.object({ CUP: place, BOWL: place, BOX: place, BAG: place }),
    colours: z.object({ A: hexSchema, B: hexSchema, C: hexSchema, D: hexSchema }),
    face: sampleFaceSchema,
    nameInk: inkSchema,
    lineInk: inkSchema,
    labelStyle: z.enum(["ROUND", "PLAQUE"]).nullish(),
    labelFill: inkSchema.nullish(),
    labelLine: inkSchema.nullish(),
    spaced: z.boolean(),
    saySmall: z.boolean(),
    pieces: z.array(pieceSchema),
  })
  .refine(
    ({ pieces }) => pieces.every(({ role, room }) => !["FRAME", "RING"].includes(role) || room),
    "What words stand in says how much room they have",
  );

/** `GET /design-library-samples/studio`: the shown samples. One this studio cannot read is left out. */
export const sampleListDtoSchema = z.object({ items: readable(sampleDtoSchema) });

/** `GET /design-library-samples/studio/drawings/{key}`: the outlines of one drawing. They never change. */
export const sampleDrawingSchema = libraryDrawingSchema
  .omit({ name: true })
  .extend({ key: keySchema });

export type SampleDto = z.infer<typeof sampleDtoSchema>;
export type SamplePieceDto = SampleDto["pieces"][number];
export type SampleDrawing = z.infer<typeof sampleDrawingSchema>;
