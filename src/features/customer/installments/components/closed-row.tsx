"use client";

import { useState } from "react";

import { ReceiptsPanel, ReceiptsToggle } from "@/components/storefront/installment-receipts";
import { formatDate } from "@/lib/format/date";
import { formatMoney } from "@/lib/format/money";
import type { Installment } from "@/lib/installments";

import { GoodsRow, underRow } from "./goods-row";

/** One installment nothing is owed on any more: how it was paid, and the paper that confirms it, open under it. */
export function ClosedRow({ installment, linked }: { installment: Installment; linked: boolean }) {
  const { currency, amount, paidAmount, paidAt, cancelledAt } = installment;
  const [open, setOpen] = useState(false);
  const paid = installment.status === "PAID";
  const day = paid ? paidAt : cancelledAt;
  const reduced = installment.reducedAmount ?? 0;
  return (
    <GoodsRow
      installment={installment}
      linked={linked}
      amount={formatMoney(paid ? paidAmount : amount, currency)}
      quiet={!paid}
      day={day ? formatDate(day) : null}
      action={
        paidAmount > 0 ? (
          <ReceiptsToggle
            bare
            installment={installment}
            open={open}
            onToggle={() => setOpen(!open)}
          />
        ) : null
      }
    >
      {paid && reduced > 0 ? (
        <p className={`text-ink-secondary tabular-nums ${underRow}`}>
          Cả đợt {formatMoney(amount, currency)}, đã giảm {formatMoney(reduced, currency)}
        </p>
      ) : null}
      {open ? <ReceiptsPanel installment={installment} className={underRow} /> : null}
    </GoodsRow>
  );
}
