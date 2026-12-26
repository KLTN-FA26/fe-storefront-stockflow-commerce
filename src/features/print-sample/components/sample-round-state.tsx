import Link from "next/link";

import { cta } from "@/components/storefront/cta";
import { PRINT_SAMPLE_ROUND_STATUS as STATUS } from "@/constants/print-samples";
import { STORE_ROUTES } from "@/constants/routes";
import { formatDate } from "@/lib/format/date";
import {
  canAnswerRound,
  sampleRoundStatusMeta,
  type PrintSample,
  type SampleRound,
} from "@/lib/print-samples";

import { answeredOn, reprintNote } from "../samples";

/** What the state means for the customer from here on; null where the state says it all. */
function meaning(sample: PrintSample, round: SampleRound): string | null {
  switch (round.status) {
    case STATUS.APPROVED:
      return sample.status === "IN_PRODUCTION" ? "Đang in hàng loạt." : null;
    case STATUS.REPRINT_REQUESTED:
      return "Chúng tôi đang in lại. Có ảnh mới, Quý khách duyệt tại trang này.";
    case STATUS.NEEDS_MEDIA:
      // Printed already: the state above says that its photos are being taken.
      return "Có ảnh, Quý khách duyệt tại trang này.";
    default:
      return "Lần mẫu này không còn chờ trả lời.";
  }
}

/** Where a round stands that asks nothing of the customer, and the way to the round that took its place. */
export function SampleRoundState({ sample, round }: { sample: PrintSample; round: SampleRound }) {
  const newer = sample.rounds
    .filter((other) => other.roundNo > round.roundNo)
    .sort((a, b) => b.roundNo - a.roundNo)[0];
  if (canAnswerRound(sample, round)) return null;
  const day = answeredOn(round);
  const note = round.skus.length === 1 ? reprintNote(round) : null;
  const waiting = round.status === STATUS.WAITING;
  return (
    <div role="status" className="border-border-default mt-5 border-t pt-5">
      {waiting ? null : (
        <p className="text-sub font-semibold">{sampleRoundStatusMeta(round.status).label}</p>
      )}
      {day && !waiting ? (
        <p className="text-note text-ink-secondary tabular-nums">
          Quý khách trả lời ngày {formatDate(day)}
        </p>
      ) : null}
      {note ? <p className="text-support mt-3 text-pretty whitespace-pre-line">{note}</p> : null}
      {newer ? (
        <Link href={STORE_ROUTES.printSamples.round(newer.id)} className={`${cta()} mt-4`}>
          {canAnswerRound(sample, newer) ? "Xem và duyệt" : "Xem mẫu in"} lần {newer.roundNo}
        </Link>
      ) : meaning(sample, round) ? (
        <p className="text-support mt-3 text-pretty">{meaning(sample, round)}</p>
      ) : null}
    </div>
  );
}
