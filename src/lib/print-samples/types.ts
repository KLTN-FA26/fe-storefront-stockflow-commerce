import type { PRINT_SAMPLE_ANSWERS } from "@/constants/print-samples";

import type {
  printSampleDtoSchema,
  printSamplePageDtoSchema,
  sampleAnswersInputSchema,
  sampleMediaDtoSchema,
  sampleRoundDtoSchema,
  sampleSkuDtoSchema,
} from "./schemas";
import type { z } from "zod";

export type PrintSample = z.infer<typeof printSampleDtoSchema>;
export type PrintSamplePage = z.infer<typeof printSamplePageDtoSchema>;
export type SampleRound = z.infer<typeof sampleRoundDtoSchema>;
export type SampleSku = z.infer<typeof sampleSkuDtoSchema>;
export type SampleMedia = z.infer<typeof sampleMediaDtoSchema>;
export type SampleAnswer = (typeof PRINT_SAMPLE_ANSWERS)[number];
export type SampleAnswersInput = z.input<typeof sampleAnswersInputSchema>;

/** What a thumbnail or the gallery needs of a photo or video; the chat card's media has no size or date. */
export interface SampleMediaItem {
  id: string;
  fileName?: string | null | undefined;
  contentType?: string | null | undefined;
  video: boolean;
}

export interface PrintSamplesParams {
  /** 1-based, as the UI counts; the wire is 0-based. */
  page: number;
  size: number;
}
