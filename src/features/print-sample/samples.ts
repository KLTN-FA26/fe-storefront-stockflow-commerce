import { PRINT_SAMPLE_LABELS as L, PRINT_SAMPLE_ROUND_STATUS } from "@/constants/print-samples";
import {
  canAnswerRound,
  generalMediaOf,
  mediaLabel,
  skuTitle,
  type PrintSample,
  type SampleMediaItem,
  type SampleRound,
  type SampleSku,
} from "@/lib/print-samples";

/** A production order in the list: the round it stands at, and whether that round waits for this customer. */
export interface SampleEntry {
  sample: PrintSample;
  round: SampleRound;
  waiting: boolean;
}

/**
 * The list, one entry for a production order's goods and not one for each time they were printed: the round it waits
 * on, else its newest. What waits for the customer comes apart from the rest (K12).
 */
export function sampleEntries(samples: readonly PrintSample[]): {
  waiting: SampleEntry[];
  settled: SampleEntry[];
} {
  const entries = samples.flatMap((sample): SampleEntry[] => {
    const rounds = [...sample.rounds].sort((a, b) => b.roundNo - a.roundNo);
    const round = rounds.find((one) => canAnswerRound(sample, one)) ?? rounds[0];
    return round ? [{ sample, round, waiting: canAnswerRound(sample, round) }] : [];
  });
  return {
    waiting: entries.filter((entry) => entry.waiting),
    settled: entries.filter((entry) => !entry.waiting),
  };
}

/** The goods of a round in one line, as an order's own title. */
export const roundGoods = (round: Pick<SampleRound, "skus">): string =>
  round.skus.map(skuTitle).join(", ") || L.status.unknown;

/** The day the last answer of a round was given; null while none was. */
export function answeredOn(round: SampleRound): string | null {
  const days = [round.answeredAt, ...round.skus.map((sku) => sku.answeredAt)].filter(
    (at): at is string => Boolean(at),
  );
  return days.sort((a, b) => Date.parse(a) - Date.parse(b)).at(-1) ?? null;
}

/** What the customer wrote on a round that was sent back: the note of the round, or of its first SKU that has one. */
export const reprintNote = (round: SampleRound): string | null =>
  round.skus.find((sku) => sku.answer === "REPRINT_REQUESTED" && sku.note?.trim())?.note?.trim() ??
  (round.status === PRINT_SAMPLE_ROUND_STATUS.REPRINT_REQUESTED
    ? round.customerNote?.trim() || null
    : null);

/** One photo to look at, under the name the customer reads: "Ảnh 2 · Ly giấy 12oz". */
export interface SamplePhoto {
  media: SampleMediaItem;
  label: string;
}

/** What a round shows of one SKU: its own photos, then those of the round as a whole ("Ảnh chung"). */
export function photosOf(
  round: SampleRound,
  sku: SampleSku | undefined,
): { own: SamplePhoto[]; general: SamplePhoto[] } {
  const named = (media: readonly SampleMediaItem[], title: string) =>
    media.map((one, index) => ({ media: one, label: mediaLabel(one, index + 1, title) }));
  return {
    own: sku ? named(sku.media, skuTitle(sku)) : [],
    general: named(generalMediaOf(round.media, round.skus), L.generalMedia),
  };
}

/** As many windows as can stand side by side and still be judged at a glance. */
const WINDOWS = 3;

/** One window of a round in the list: what stands in it, and what it is a photo of. */
export interface SampleWindowOf {
  key: string;
  said: readonly (string | null | undefined)[];
  /** Undefined while there is no still photo: the bare goods stand there. */
  media: SampleMediaItem | undefined;
}

/**
 * What a waiting round shows in the list: the first photo of each of its goods; a round of one kind of goods up to
 * `ofOne` of its photos.
 */
export function windowsOf(round: SampleRound, ofOne: number): SampleWindowOf[] {
  const stills = (sku: SampleSku | undefined) => {
    const { own, general } = photosOf(round, sku);
    return [...own, ...general].filter(({ media }) => !media.video).map(({ media }) => media);
  };
  const [only, ...others] = round.skus;
  if (others.length === 0) {
    const photos = stills(only).slice(0, ofOne);
    return (photos.length > 0 ? photos : [undefined]).map((media, index) => ({
      key: media?.id ?? String(index),
      said: [only?.name, only?.sku],
      media,
    }));
  }
  return round.skus.slice(0, WINDOWS).map((sku) => ({
    key: sku.productionOrderLineId,
    said: [sku.name, sku.sku],
    media: stills(sku)[0],
  }));
}

/** The same goods in another round: by its line, or by its code where the round was sent under another line. */
export const sameSku = (round: SampleRound, sku: SampleSku): SampleSku | undefined =>
  round.skus.find((other) => other.productionOrderLineId === sku.productionOrderLineId) ??
  round.skus.find((other) => Boolean(sku.sku) && other.sku === sku.sku);

/** Goods whose names are the same are told apart by their codes, which are otherwise not shown. */
export const needsCode = (round: SampleRound, sku: SampleSku): boolean =>
  round.skus.some(
    (other) =>
      other.productionOrderLineId !== sku.productionOrderLineId &&
      skuTitle(other) === skuTitle(sku),
  );
