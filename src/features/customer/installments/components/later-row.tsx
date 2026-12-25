"use client";

import { useState } from "react";

import { ReceiptsPanel, ReceiptsToggle } from "@/components/storefront/installment-receipts";
import { cn } from "@/lib/cn";
import { formatMoney } from "@/lib/format/money";
import { installmentDueNote, installmentTitle, type Installment } from "@/lib/installments";

import { quietLink } from "../../shared/links";
import { dayText, milestoneText } from "../milestone-text";
import { GoodsRow, underRow } from "./goods-row";
import { Reckoning, UnderReview } from "./installment-standing";
import { SLIP_ID } from "./payment-slip";

/** One installment that is not due yet: it asks for nothing, and can be paid ahead (15 §4.2 step 6). */
export function LaterRow({
  installment,
  linked,
  shown,
  onShow,
}: {
  installment: Installment;
  linked: boolean;
  /** Its slip lies beside the list. */
  shown: boolean;
  onShow: () => void;
}) {
  const [open, setOpen] = useState(false);
  const milestone = milestoneText(installment);
  const note = installmentDueNote(installment);
  const words = shown ? "Đang hiện" : "Chuyển khoản trước";
  return (
    <GoodsRow
      installment={installment}
      linked={linked}
      about={
        <>
          {milestone ? <span>{milestone}</span> : null}
          {installment.paidAmount > 0 ? (
            <ReceiptsToggle
              installment={installment}
              open={open}
              onToggle={() => setOpen(!open)}
              className={cn("-my-2.5", quietLink)}
            />
          ) : null}
        </>
      }
      amount={formatMoney(installment.outstanding, installment.currency)}
      day={note ? null : dayText(installment)}
      action={
        <button
          type="button"
          aria-pressed={shown}
          aria-controls={SLIP_ID}
          aria-label={`${words}, ${installmentTitle(installment)}, đơn ${installment.orderNumber}`}
          className={cn(
            "min-h-11 cursor-pointer justify-self-end font-semibold whitespace-nowrap @max-[40rem]:col-span-full",
            !shown && "underline underline-offset-4",
          )}
          onClick={onShow}
        >
          {words}
        </button>
      }
    >
      <Reckoning installment={installment} className={underRow} />
      <UnderReview installment={installment} className={underRow} />
      {note ? (
        <p className={`text-ink-secondary max-w-[38em] text-pretty ${underRow}`}>{note}</p>
      ) : null}
      {open ? <ReceiptsPanel installment={installment} className={underRow} /> : null}
    </GoodsRow>
  );
}
