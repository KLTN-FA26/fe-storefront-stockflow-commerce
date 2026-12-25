"use client";

import { useState } from "react";

import type { Installment } from "@/lib/installments";

import { ClosedRow } from "./closed-row";
import { Fold } from "./fold";

/** The installments nothing is owed on any more, of one kind. */
export function ClosedInstallments({
  id,
  title,
  rows,
  initiallyOpen,
  targetId,
}: {
  id?: string;
  title: string;
  rows: readonly Installment[];
  initiallyOpen: boolean;
  /** The one the page was opened for. */
  targetId: string | null;
}) {
  const [open, setOpen] = useState(initiallyOpen);
  if (rows.length === 0) return null;
  return (
    <Fold id={id} title={title} count={rows.length} open={open} onOpenChange={setOpen}>
      <ul aria-label={title}>
        {rows.map((installment) => (
          <ClosedRow
            key={installment.installmentId}
            installment={installment}
            linked={installment.installmentId === targetId}
          />
        ))}
      </ul>
    </Fold>
  );
}
