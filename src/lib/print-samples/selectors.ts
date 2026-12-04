import { PRINT_SAMPLE_LABELS as L, PRINT_SAMPLE_ROUND_STATUS } from "@/constants/print-samples";
import type { SemanticTone } from "@/lib/domain/types";

import type { PrintSample, SampleAnswer, SampleMediaItem, SampleRound, SampleSku } from "./types";

export interface SampleStatusMeta {
  label: string;
  tone: SemanticTone;
}

/** The round's status as the customer reads it; one the FE does not know yet is neutral, never the raw code. */
export function sampleRoundStatusMeta(status: string): SampleStatusMeta {
  switch (status) {
    case PRINT_SAMPLE_ROUND_STATUS.NEEDS_MEDIA:
      return { label: L.status.NEEDS_MEDIA, tone: "info" };
    case PRINT_SAMPLE_ROUND_STATUS.WAITING:
      return { label: L.status.WAITING, tone: "warning" };
    case PRINT_SAMPLE_ROUND_STATUS.APPROVED:
      return { label: L.status.APPROVED, tone: "positive" };
    case PRINT_SAMPLE_ROUND_STATUS.REPRINT_REQUESTED:
      return { label: L.status.REPRINT_REQUESTED, tone: "info" };
    default:
      return { label: L.status.unknown, tone: "neutral" };
  }
}

/** A SKU's answer as the customer reads it; null while it waits. */
export function skuAnswerMeta(answer: string | null | undefined): SampleStatusMeta | null {
  if (!answer) return null;
  if (answer === "APPROVED") return { label: L.answered.APPROVED, tone: "positive" };
  if (answer === "REPRINT_REQUESTED") return { label: L.answered.REPRINT_REQUESTED, tone: "info" };
  return { label: L.answered.other, tone: "neutral" };
}

/** The customer may answer this round: it is the one its production order waits on (SAMPLE_PENDING). */
export const canAnswerRound = (sample: PrintSample, round: SampleRound): boolean =>
  sample.waitingRoundId === round.id && round.status === PRINT_SAMPLE_ROUND_STATUS.WAITING;

/** A SKU still waiting for the customer's answer. */
export const isSkuWaiting = (sku: SampleSku): boolean => !sku.answer;

/**
 * Photos uploaded before answers per SKU (`productionOrderLineId` null): "Ảnh chung". Read as the round's photos that
 * no SKU lists, so a photo of a line the round no longer shows is not hidden either, and the chat card's media (which
 * carries no line) works the same.
 */
export function generalMediaOf<M extends { id: string }>(
  roundMedia: readonly M[],
  skus: readonly { media: readonly { id: string }[] }[],
): M[] {
  const shown = new Set(skus.flatMap((sku) => sku.media.map((media) => media.id)));
  return roundMedia.filter((media) => !shown.has(media.id));
}

/**
 * ASSUMPTION (D137): the BE refuses an answer for a SKU with no photo of its own (SAMPLE_ROUND_LINE_NO_MEDIA); a round
 * whose photos are all general (uploaded before answers per SKU) is still answered on them, so those count here.
 */
export const hasPhotos = (sku: SampleSku, generalCount: number): boolean =>
  sku.media.length > 0 || generalCount > 0;

/** The round the page should open: the one named, else nothing. */
export const roundOf = (sample: PrintSample | undefined, roundId: string): SampleRound | null =>
  sample?.rounds.find((round) => round.id.toLowerCase() === roundId.toLowerCase()) ?? null;

/** The navigation's badge: rounds waiting for the customer, across the production orders that wait. */
export const waitingRoundCount = (samples: readonly PrintSample[] | undefined): number =>
  (samples ?? []).filter((sample) => Boolean(sample.waitingRoundId)).length;

/**
 * A photo or video as the customer reads it (UX round 3, K12): its kind and position among the SKU's media, and
 * what it shows - "Ảnh 2 · Ly giấy 12oz" - instead of the file name the factory uploaded.
 */
export const mediaLabel = (
  media: Pick<SampleMediaItem, "video">,
  position: number,
  title: string,
): string => L.gallery.item(media.video === true, position, title);

/** The SKU's name as the customer knows it: its product name, else its code. */
export const skuTitle = (sku: Pick<SampleSku, "name" | "sku">): string =>
  sku.name?.trim() || sku.sku?.trim() || L.status.unknown;

export interface AnswerSummary {
  approved: string[];
  reprint: string[];
  /** SKUs still waiting that the customer left unanswered this time. */
  untouched: number;
}

/** "Duyệt: …, In lại: …" before sending, from the answers chosen and the SKUs still waiting. */
export function answerSummary(
  skus: readonly SampleSku[],
  chosen: Readonly<Record<string, SampleAnswer | undefined>>,
): AnswerSummary {
  const waiting = skus.filter(isSkuWaiting);
  const pick = (answer: SampleAnswer) =>
    waiting.filter((sku) => chosen[sku.productionOrderLineId] === answer).map(skuTitle);
  const approved = pick("APPROVED");
  const reprint = pick("REPRINT_REQUESTED");
  return { approved, reprint, untouched: waiting.length - approved.length - reprint.length };
}

/** Every SKU of the round approved: mass printing starts (the round's own status says so). */
export const isRoundApproved = (round: SampleRound): boolean =>
  round.status === PRINT_SAMPLE_ROUND_STATUS.APPROVED;

/** The production order's other rounds, newest first, for the history under the round. */
export const earlierRoundsOf = (sample: PrintSample, round: SampleRound): SampleRound[] =>
  sample.rounds.filter((other) => other.id !== round.id).sort((a, b) => b.roundNo - a.roundNo);

/** The number of the sales order a sample is for (BE `salesOrderNumber`, K12); null when the BE could not read it. */
export const sampleOrderNumber = (sample: Pick<PrintSample, "salesOrderNumber">): string | null =>
  sample.salesOrderNumber?.trim() || null;

/**
 * The list's rows: production orders in the BE's order (a round waiting first), each one's rounds newest first, the
 * round its production order waits on marked.
 */
export function listedRounds(
  samples: readonly PrintSample[],
): { round: SampleRound; waiting: boolean; orderNumber: string | null }[] {
  const rows = samples.flatMap((sample) =>
    [...sample.rounds]
      .sort((a, b) => b.roundNo - a.roundNo)
      .map((round) => ({
        round,
        waiting: canAnswerRound(sample, round),
        orderNumber: sampleOrderNumber(sample),
      })),
  );
  // UX round 3, K12: every round waiting for an answer before any answered one, whichever order it is of.
  return [...rows.filter((row) => row.waiting), ...rows.filter((row) => !row.waiting)];
}
