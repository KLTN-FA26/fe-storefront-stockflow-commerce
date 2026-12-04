import { PRINT_SAMPLE_API } from "@/constants/print-samples";
import { api } from "@/lib/api/client";

import {
  printSampleDtoSchema,
  printSampleListDtoSchema,
  printSamplePageDtoSchema,
  sampleAnswersInputSchema,
  sampleMediaLinkDtoSchema,
} from "./schemas";
import type { PrintSample, PrintSamplePage, PrintSamplesParams, SampleAnswersInput } from "./types";

const withSignal = (signal?: AbortSignal) => (signal ? { signal } : {});

/** GET /customer/production-samples/rounds — every production order with rounds, waiting first. 1-based out. */
export async function listMyPrintSamples(
  params: PrintSamplesParams,
  signal?: AbortSignal,
): Promise<PrintSamplePage> {
  const { data } = await api.get<unknown>(PRINT_SAMPLE_API.rounds, {
    params: { page: Math.max(params.page, 1) - 1, size: params.size },
    ...withSignal(signal),
  });
  const page = printSamplePageDtoSchema.parse(data);
  return { ...page, page: page.page + 1 };
}

/** GET /customer/production-samples — the production orders whose round waits for the customer (the badge). */
export async function listAwaitingPrintSamples(signal?: AbortSignal): Promise<PrintSample[]> {
  const { data } = await api.get<unknown>(PRINT_SAMPLE_API.awaiting, withSignal(signal));
  return printSampleListDtoSchema.parse(data);
}

/** GET /customer/production-samples/{roundId} — the round with its production order's other rounds. */
export async function getMyPrintSampleRound(
  roundId: string,
  signal?: AbortSignal,
): Promise<PrintSample> {
  const { data } = await api.get<unknown>(PRINT_SAMPLE_API.round(roundId), withSignal(signal));
  return printSampleDtoSchema.parse(data);
}

/** POST /customer/production-samples/{roundId}/answers (D137): the answers of several SKUs at once. */
export async function answerPrintSampleSkus(
  roundId: string,
  input: SampleAnswersInput,
): Promise<PrintSample> {
  const { answers } = sampleAnswersInputSchema.parse(input);
  const { data } = await api.post<unknown>(PRINT_SAMPLE_API.answers(roundId), {
    answers: answers.map(({ productionOrderLineId, answer, note }) => ({
      productionOrderLineId,
      answer,
      ...(answer === "REPRINT_REQUESTED" ? { note } : {}),
    })),
  });
  return printSampleDtoSchema.parse(data);
}

/** GET …/{roundId}/media/{mediaId}/view-url — a short-lived link to one photo or video. */
export async function getSampleMediaLink(
  roundId: string,
  mediaId: string,
  signal?: AbortSignal,
): Promise<string> {
  const { data } = await api.get<unknown>(
    PRINT_SAMPLE_API.mediaLink(roundId, mediaId),
    withSignal(signal),
  );
  return sampleMediaLinkDtoSchema.parse(data).url;
}
