"use client";

import Link from "next/link";

import { STORE_ROUTES } from "@/constants";
import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";

import { Button } from "@/components/ui/button";

import { CARD_LINK } from "./card-frame";

interface SampleCardFooterProps {
  roundId: string;
  /** The whole-round answers: only on a card posted before D137, which names no SKU line. */
  canApprove: boolean;
  canReprint: boolean;
  pending: boolean;
  onApprove: () => void;
  onReprint: () => void;
}

const ACTION = "min-h-11 rounded-[var(--r-md)] px-4";

/** The sample card's foot: the whole-round answers of an older card, and the link to the samples page at the round. */
export function SampleCardFooter({
  roundId,
  canApprove,
  canReprint,
  pending,
  onApprove,
  onReprint,
}: SampleCardFooterProps) {
  return (
    <>
      {canApprove ? (
        <Button type="button" disabled={pending} className={ACTION} onClick={onApprove}>
          {pending ? L.submitting : L.approve}
        </Button>
      ) : null}
      {canReprint ? (
        <Button
          type="button"
          variant="outline"
          disabled={pending}
          className={ACTION}
          onClick={onReprint}
        >
          {L.card.reprintRound}
        </Button>
      ) : null}
      <Link href={STORE_ROUTES.printSamples.round(roundId)} className={CARD_LINK}>
        {L.viewAndApprove}
      </Link>
    </>
  );
}
