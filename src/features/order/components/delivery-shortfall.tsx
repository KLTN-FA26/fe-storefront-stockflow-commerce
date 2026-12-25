import {
  SHORTFALL_CHOICE_CONSEQUENCE,
  SHORTFALL_CHOICE_PAID_UP,
  SHORTFALL_DUE_LATER,
  SHORTFALL_TEXT as T,
  chosenShortfallText,
  makeUpPending,
  offeredShortfallOptions,
  shortfallChoiceLabel,
  shortfallThresholdText,
  type CustomerShortfallCard,
} from "@/lib/domain/shortfall-card";
import { formatDate } from "@/lib/format/date";

/** Where it stands, in sentences (17 §5.8): by when to agree, what was agreed and by whom, what was done about it. */
function standingOf(card: CustomerShortfallCard): string[] {
  const lines: string[] = [];
  if (card.status === "SENT") {
    const due = card.chooseDueOn ? formatDate(card.chooseDueOn) : null;
    lines.push(
      due === null
        ? T.contactSales
        : card.legacyContract
          ? T.dueLegacy(due)
          : T.due(due, card.missingCartons),
    );
  }
  const chosen = chosenShortfallText(card);
  if (chosen) lines.push(`${chosen}.`);
  if (card.status === "ANSWERED") lines.push(T.awaitingSales);
  if (card.status === "EXECUTED") {
    if (card.executedAt) lines.push(T.executed(formatDate(card.executedAt)));
    if (makeUpPending(card)) lines.push(T.makeUpPending);
    if (card.makeUpShipmentCode) lines.push(T.makeUp(card.makeUpShipmentCode));
    if (card.choice === "REDUCE") lines.push(T.reducedMoney);
  }
  if (card.status === "EXPIRED") lines.push(T.expired);
  return lines;
}

/**
 * Cartons missing from a delivery (17 §4.16, 16 §4.6 step 22a): whether the contract's tolerance covers them, the ways to
 * settle it, what each does to the money, and by when. To read, not to press: what is agreed is recorded by our side
 * (GT-43). No carton codes, incidents, photographs or names of staff (16 BR-07).
 */
export function DeliveryShortfall({
  card,
  paidUp = false,
  redelivered = [],
}: {
  card: CustomerShortfallCard;
  /** Nothing of the order is left to pay. */
  paidUp?: boolean;
  /** The batches that were not taken: one of them comes again before it is a "next batch". */
  redelivered?: readonly number[];
}) {
  const options = offeredShortfallOptions(card);
  const ways = paidUp ? SHORTFALL_CHOICE_PAID_UP : SHORTFALL_CHOICE_CONSEQUENCE;
  return (
    <>
      <p className="max-w-[44em] text-pretty">{shortfallThresholdText(card)}</p>
      {options.length > 0 && paidUp ? <p>{T.paidUp}</p> : null}
      {options.length > 0 ? (
        <ul className="grid gap-x-10 gap-y-5 @2xl:grid-cols-3" aria-label={T.optionsLabel}>
          {options.map(({ choice, targetBatchSeq }) => {
            const again =
              choice === "MAKE_UP_WITH_NEXT_BATCH" &&
              targetBatchSeq !== null &&
              redelivered.includes(targetBatchSeq);
            return (
              <li key={choice} className="border-ink-primary border-t pt-3">
                <p className="font-semibold">
                  {again ? T.withRedelivery : shortfallChoiceLabel(choice, targetBatchSeq)}
                </p>
                <p className="text-note text-ink-secondary mt-1 text-pretty">
                  {again
                    ? [T.withRedeliveryWay, paidUp ? null : SHORTFALL_DUE_LATER]
                        .filter(Boolean)
                        .join(" ")
                    : ways[choice]}
                </p>
              </li>
            );
          })}
        </ul>
      ) : null}
      <p className="max-w-[44em] text-pretty">{standingOf(card).join(" ")}</p>
    </>
  );
}
