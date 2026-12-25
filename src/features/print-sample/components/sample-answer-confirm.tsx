"use client";

import { GoodsLine } from "@/components/storefront/desk/paper";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import { PRINT_SAMPLE_LABELS as L } from "@/constants/print-samples";
import { isSkuWaiting, skuTitle, type SampleRound } from "@/lib/print-samples";

import type { SampleAnswerForm } from "../answer-form";

interface SampleAnswerConfirmProps {
  round: SampleRound;
  /** The answers about to go; null: nothing is being asked. */
  asked: SampleAnswerForm | null;
  designs: Readonly<Record<string, string>>;
  pending: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}

/**
 * The step before sending: the answers read back with the goods they are about. The last approval of a round starts mass
 * printing, which cannot be undone (SF-UX-25), and an answer once sent is final.
 */
export function SampleAnswerConfirm({
  round,
  asked,
  designs,
  pending,
  onCancel,
  onConfirm,
}: SampleAnswerConfirmProps) {
  const draftOf = (line: string) => asked?.drafts[line];
  const given = round.skus.filter((sku) => draftOf(sku.productionOrderLineId)?.answer);
  const left = round.skus.filter(isSkuWaiting).length - given.length;
  const prints = round.skus.every(
    (sku) => (sku.answer ?? draftOf(sku.productionOrderLineId)?.answer) === "APPROVED",
  );
  return (
    <Dialog
      open={asked !== null}
      onOpenChange={(open) => (open || pending ? undefined : onCancel())}
    >
      <DialogContent className="sm:max-w-lg">
        <DialogHeader>
          <DialogTitle>{prints ? "Duyệt mẫu in này?" : "Gửi trả lời mẫu in?"}</DialogTitle>
          <DialogDescription>
            {prints
              ? "Chúng tôi sẽ in hàng loạt theo mẫu này. Mẫu đã duyệt là căn cứ nghiệm thu và không đổi được nữa."
              : "Trả lời đã gửi thì không sửa được."}
          </DialogDescription>
        </DialogHeader>
        <ul className="divide-border-default border-border-default divide-y border-y">
          {given.map((sku) => {
            const draft = draftOf(sku.productionOrderLineId);
            const again = draft?.answer === "REPRINT_REQUESTED";
            return (
              <li key={sku.productionOrderLineId} className="py-3">
                <GoodsLine
                  said={[sku.name, sku.sku]}
                  src={sku.sku ? designs[sku.sku] : null}
                  name={skuTitle(sku)}
                  className="items-center"
                >
                  {prints ? null : (
                    <p className="text-ink-secondary">{again ? "In lại" : "Duyệt"}</p>
                  )}
                  {again ? (
                    <p className="break-words whitespace-pre-line">{draft.note.trim()}</p>
                  ) : null}
                </GoodsLine>
              </li>
            );
          })}
        </ul>
        {left > 0 ? (
          <p className="text-note text-ink-secondary">
            {left} mặt hàng chưa trả lời vẫn chờ Quý khách.
          </p>
        ) : null}
        <DialogFooter>
          <Button type="button" variant="outline" disabled={pending} onClick={onCancel}>
            {L.confirmBack}
          </Button>
          <Button type="button" disabled={pending} onClick={onConfirm}>
            {pending ? L.submitting : prints ? L.approve : "Gửi trả lời"}
          </Button>
        </DialogFooter>
      </DialogContent>
    </Dialog>
  );
}
