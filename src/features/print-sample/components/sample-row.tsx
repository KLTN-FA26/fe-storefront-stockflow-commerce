"use client";

import { DealRow } from "@/components/storefront/desk/deal-row";
import { PRINT_SAMPLE_LABELS as L, PRINT_SAMPLE_ROUND_STATUS } from "@/constants/print-samples";
import { STORE_ROUTES } from "@/constants/routes";
import { useSeen } from "@/hooks/use-seen";
import { goodsOfDeal } from "@/lib/domain/goods-count";
import { formatDate } from "@/lib/format/date";
import { sampleOrderNumber, sampleRoundStatusMeta, skuTitle } from "@/lib/print-samples";

import { useOrderDesigns } from "../queries";
import { answeredOn, reprintNote, type SampleEntry } from "../samples";

/** The day it was answered and what followed: printed in quantity, or what the customer wanted otherwise. */
function noteOf({ sample, round }: SampleEntry): string | null {
  const day = answeredOn(round);
  const since = day ? `Ngày ${formatDate(day)}` : null;
  const then =
    round.status === PRINT_SAMPLE_ROUND_STATUS.APPROVED
      ? sample.status === "IN_PRODUCTION"
        ? "đang in hàng loạt"
        : null
      : reprintNote(round);
  return [since, then].filter(Boolean).join(" · ") || null;
}

/** A sample that asks nothing of the customer. It wears the picture its order wears in every other list. */
export function SampleRow({ entry }: { entry: SampleEntry }) {
  const { sample, round } = entry;
  const [ref, seen] = useSeen<HTMLElement>();
  const designs = useOrderDesigns(sample.salesOrderId, seen);
  const sku = round.skus[0];
  const orderNumber = sampleOrderNumber(sample);
  return (
    <DealRow
      ref={ref}
      href={STORE_ROUTES.printSamples.round(round.id)}
      label={`Xem ${L.roundTitle(round.roundNo).toLowerCase()}`}
      picture={{
        said: [sku?.name, sku?.sku],
        src: sku?.sku ? designs.data?.[sku.sku] : undefined,
        pending: Boolean(sample.salesOrderId) && designs.isPending,
      }}
      title={goodsOfDeal(sku && skuTitle(sku), round.skus.length) ?? L.status.unknown}
      meta={[L.roundTitle(round.roundNo), orderNumber ? `Đơn ${orderNumber}` : null]
        .filter(Boolean)
        .join(" · ")}
      state={sampleRoundStatusMeta(round.status).label}
      note={noteOf(entry)}
    />
  );
}
