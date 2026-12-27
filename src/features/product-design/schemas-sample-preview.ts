import { z } from "zod";

import { sampleDrawingSchema, sampleDtoSchema } from "./schemas-sample";
import type { ShownFamily } from "./samples/shown-on";

// What the back office and the hidden page that draws a sample for it say to one another (docs 12 §4.13). Both sides
// keep to `SAMPLE_PREVIEW_PROTOCOL`: a page of another one is not spoken to.

export const SAMPLE_PREVIEW_PROTOCOL = 1;

/** The back office asks for `sample` drawn: as the studio would read it, with the outlines it is made of. */
export const samplePreviewRequestSchema = z.object({
  type: z.literal("sample-preview:draw"),
  requestId: z.string().min(1),
  sample: sampleDtoSchema,
  drawings: z.record(z.string(), sampleDrawingSchema.omit({ key: true })),
  words: z.object({ name: z.string(), line: z.string() }),
  oneInk: z.boolean(),
});
export type SamplePreviewRequest = z.infer<typeof samplePreviewRequestSchema>;

/** `FAMILY`: the sample is not offered on this kind of product. `NO_ROOM`: it cannot be printed on it. */
export type SamplePicture = { product: ShownFamily } & (
  { image: Blob } | { reason: "FAMILY" | "NO_ROOM" }
);

export type SamplePreviewAnswer =
  | { type: "sample-preview:ready"; protocol: typeof SAMPLE_PREVIEW_PROTOCOL }
  | { type: "sample-preview:drawn"; requestId: string; pictures: SamplePicture[] }
  | { type: "sample-preview:failed"; requestId: string };
