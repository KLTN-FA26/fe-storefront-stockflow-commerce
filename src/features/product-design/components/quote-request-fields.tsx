"use client";

import { formatNumber } from "@/lib/format";

/** The date input's own error, or the hint under it. */
export function described(id: string, error: string | undefined) {
  return error ? `${id}-hint ${id}-error` : `${id}-hint`;
}

/** The whole number of cartons typed, or null while it is not one. */
const typedCartons = (text: string | undefined) => {
  const value = text?.trim() ?? "";
  return /^\d+$/.test(value) && Number(value) > 0 ? Number(value) : null;
};

/**
 * "Mỗi thùng 1.000 cái", and "50.000 cái" for what is typed (SF-UX-9): a buyer thinks in pieces, the request counts
 * cartons. Nothing without the variant's carton spec.
 */
export function CartonsInPieces({
  id,
  unitsPerCarton,
  cartons,
}: {
  id: string;
  unitsPerCarton: number | null | undefined;
  cartons: string | undefined;
}) {
  if (!unitsPerCarton) return null;
  const typed = typedCartons(cartons);
  return (
    <p id={id} aria-live="polite" className="text-ink-secondary text-note tabular-nums">
      {typed
        ? `${formatNumber(typed * unitsPerCarton)} cái`
        : `Mỗi thùng ${formatNumber(unitsPerCarton)} cái`}
    </p>
  );
}
