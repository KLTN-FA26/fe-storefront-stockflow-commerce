/** The print samples of one order, found among the customer's: a sample names its order, the order no sample. */

import {
  generalMediaOf,
  useMyPrintSamples,
  type PrintSample,
  type SampleMediaItem,
  type SampleRound,
} from "@/lib/print-samples";

/** The samples asked for at once: the list has the newest ones, and there is no way yet to ask for those of an order. */
const SAMPLES = 50;

export interface OrderSample {
  round: SampleRound;
  /** Of a round approved whole: the day, and the first photo of what was approved. */
  approved: { on: string | null; photo: SampleMediaItem | null } | null;
}

const answeredOn = (round: SampleRound): string | null =>
  [round.answeredAt, ...round.skus.map(({ answeredAt }) => answeredAt)]
    .filter((at): at is string => Boolean(at))
    .sort((a, b) => Date.parse(a) - Date.parse(b))
    .at(-1) ?? null;

/** The latest round printed for the order; null while none was. */
export function sampleOfOrder(
  samples: readonly PrintSample[],
  orderId: string,
): OrderSample | null {
  const id = orderId.toLowerCase();
  const round = samples
    .filter(({ salesOrderId }) => salesOrderId?.toLowerCase() === id)
    .flatMap(({ rounds }) => rounds)
    .sort(
      (a, b) =>
        Date.parse(b.openedAt ?? "") - Date.parse(a.openedAt ?? "") || b.roundNo - a.roundNo,
    )[0];
  if (!round) return null;
  const photos = [
    ...round.skus.flatMap(({ media }) => media),
    ...generalMediaOf(round.media, round.skus),
  ].filter(({ video }) => !video);
  return {
    round,
    approved:
      round.status === "APPROVED" ? { on: answeredOn(round), photo: photos[0] ?? null } : null,
  };
}

export function useSampleOfOrder(orderId: string) {
  const query = useMyPrintSamples({ page: 1, size: SAMPLES });
  return { sample: query.data ? sampleOfOrder(query.data.items, orderId) : null };
}
