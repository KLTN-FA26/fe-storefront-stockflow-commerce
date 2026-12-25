import { Check, RotateCcw } from "lucide-react";

import { formatDate } from "@/lib/format/date";
import { skuAnswerMeta, type SampleAnswer, type SampleSku } from "@/lib/print-samples";

/** What each of the goods was answered, on the slip of a round of several. */
export function AnswerGiven({
  sku,
  chosen,
  seen,
  dated,
}: {
  sku: SampleSku;
  chosen: SampleAnswer | undefined;
  /** There is a photo to answer on. */
  seen: boolean;
  /** Its own day: only where the round does not say it for all of them. */
  dated: boolean;
}) {
  const answer = sku.answer ?? chosen;
  if (!answer) return seen ? "Chưa trả lời" : "Chưa có ảnh mẫu";
  const Icon = answer === "APPROVED" ? Check : RotateCcw;
  const given = skuAnswerMeta(sku.answer)?.label;
  return (
    <>
      <Icon aria-hidden="true" className="text-ink-primary mt-1 size-4 shrink-0" />
      <span className="text-ink-primary">
        {given
          ? `${given}${dated && sku.answeredAt ? ` ngày ${formatDate(sku.answeredAt)}` : ""}`
          : answer === "APPROVED"
            ? "Duyệt"
            : "In lại"}
      </span>
    </>
  );
}
