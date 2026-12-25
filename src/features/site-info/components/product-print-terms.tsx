"use client";

import { usePrintFacts } from "../queries";
import { minimumRows } from "../selectors";
import { PRINT_TERMS_NOTE } from "../print-terms-note";

/**
 * On a product page: for each print method this product is printed by, the quantity worth ordering and the usual
 * printing time, from the print configuration (`GET /public/print-facts`). Labelled indicative: the order's quantity
 * and schedule are the quote's. Nothing while the methods or the facts are missing, or none of them has a figure.
 */
export function ProductPrintTerms({ methodCodes }: { methodCodes: readonly string[] | undefined }) {
  const { data } = usePrintFacts();
  const rows = methodCodes?.length ? minimumRows(data, new Set(methodCodes)) : [];
  if (rows.length === 0) return null;
  return (
    <section aria-labelledby="print-terms-title" className="space-y-3">
      <h2 id="print-terms-title" className="text-ink-primary text-support font-semibold">
        Số lượng và thời gian in
      </h2>
      <table className="border-border-default w-full overflow-hidden rounded-[var(--r-lg)] border text-sm">
        <caption className="sr-only">Số lượng nên đặt và thời gian in theo công nghệ in</caption>
        <thead className="bg-bg-subtle text-ink-secondary">
          <tr>
            <th scope="col" className="px-3 py-2.5 text-left font-medium">
              Công nghệ in
            </th>
            <th scope="col" className="px-3 py-2.5 text-left font-medium">
              Số lượng nên đặt
            </th>
            <th scope="col" className="px-3 py-2.5 text-left font-medium">
              Thời gian in
            </th>
          </tr>
        </thead>
        <tbody className="divide-border-default bg-bg-surface divide-y">
          {rows.map((row) => (
            <tr key={row.code}>
              <th scope="row" className="text-ink-primary px-3 py-2.5 text-left font-medium">
                {row.name}
              </th>
              <td className="text-ink-primary px-3 py-2.5 tabular-nums">{row.quantity ?? "—"}</td>
              <td className="text-ink-primary px-3 py-2.5 tabular-nums">{row.days ?? "—"}</td>
            </tr>
          ))}
        </tbody>
      </table>
      <p className="text-ink-tertiary text-xs leading-5">{PRINT_TERMS_NOTE}</p>
    </section>
  );
}
