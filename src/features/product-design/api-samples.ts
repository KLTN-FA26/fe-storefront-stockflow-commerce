import { api } from "@/lib/api/client";

import { withSignal } from "./api-request";
import {
  sampleDrawingSchema,
  sampleListDtoSchema,
  type SampleDrawing,
  type SampleDto,
} from "./schemas-sample";

export type { SampleDrawing } from "./schemas-sample";

// The finished designs of the library ("Mẫu", docs 12 §4.13), which staff make in the back office.

/** `GET /design-library-samples/studio`: the samples the customer may use. */
export async function listSamples(signal?: AbortSignal): Promise<SampleDto[]> {
  const { data } = await api.get<unknown>("/design-library-samples/studio", withSignal(signal));
  return sampleListDtoSchema.parse(data).items;
}

/** `GET /design-library-samples/studio/drawings/{key}`: the outlines of a drawing of a sample. */
export async function getSampleDrawing(key: string): Promise<SampleDrawing> {
  const { data } = await api.get<unknown>(`/design-library-samples/studio/drawings/${key}`);
  return sampleDrawingSchema.parse(data);
}
