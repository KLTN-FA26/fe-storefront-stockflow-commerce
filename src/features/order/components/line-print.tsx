import { formatNumber } from "@/lib/format/number";

import type { OrderLine } from "../types";

const LAYOUTS: Readonly<Record<string, string>> = {
  ONE_SIDE: "Một mặt",
  TWO_SIDES: "Hai mặt",
  FULL_WRAP: "Quấn quanh thân",
};

/**
 * "In lụa · Một mặt · 2 màu (2 bản)" under a line printed to the customer's design (SF-9, FE-02 §A12), and "Dưới số
 * lượng tối thiểu (1.000 cái)" when the line is under the method's minimum - a note, never a refusal. Nothing without
 * print facts.
 */
export function LinePrintText({ print }: { print: OrderLine["print"] }) {
  if (!print) return null;
  const layout = LAYOUTS[print.layout] ?? print.layout;
  return (
    <p className="text-note flex flex-wrap items-center gap-x-3 gap-y-1">
      <span>{`${print.methodName} · ${layout} · ${print.colourCount} màu (${print.plateCount} bản)`}</span>
      {print.belowMinimum === true ? (
        <span className="text-warning-ink font-semibold">
          {print.minOrderQuantity != null
            ? `Dưới số lượng tối thiểu (${formatNumber(print.minOrderQuantity)} cái)`
            : "Dưới số lượng tối thiểu"}
        </span>
      ) : null}
    </p>
  );
}
