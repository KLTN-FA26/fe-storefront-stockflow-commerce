import { formatNumber } from "@/lib/format/number";

import type { PrintFacts, PrintLayout, PrintMethodFact } from "../data/print-facts";
import { LAYOUT_NAMES } from "../data/product-looks";

/** A method as something one does: "In lụa" is "in lụa" within a sentence. */
const doing = ({ name }: PrintMethodFact) =>
  /^in\s/i.test(name) ? `in${name.slice(2)}` : `in ${name}`;
const within = (layout: PrintLayout) =>
  LAYOUT_NAMES[layout].charAt(0).toLowerCase() + LAYOUT_NAMES[layout].slice(1);
const either = (names: readonly string[]) =>
  [names.slice(0, -1).join(", "), names.at(-1)].filter(Boolean).join(" hoặc ");

/** The working days the methods take between them; nothing unless every one of them says so. */
function daysOf(methods: readonly PrintMethodFact[]) {
  const days = methods.flatMap(({ leadTimeDays }) => leadTimeDays ?? []);
  if (days.length < methods.length) return "";
  const [least, most] = [Math.min(...days), Math.max(...days)];
  return `, khoảng ${least === most ? least : `${least} đến ${most}`} ngày làm việc`;
}

/** From the fullest print to the smallest: what stands in for a layout too few pieces are asked of is the next to it. */
const LAYOUTS: readonly PrintLayout[] = ["FULL_WRAP", "TWO_SIDES", "ONE_SIDE"];

/**
 * What the print configuration advises for so many pieces of a product in the layout it stands in: the methods that
 * print it so and whose usual quantity is reached, and the working days they take. Where none is, from how many pieces
 * that layout begins, and which other one so many are enough for. Null while the configuration is silent or knows none.
 */
export function adviceOn(
  facts: PrintFacts | null,
  code: string,
  layout: PrintLayout,
  quantity: number,
): string | null {
  const printing = (each: PrintLayout) =>
    (facts?.methods ?? []).filter(({ offers }) =>
      offers.some((offer) => offer.productTypeCode === code && offer.layout === each),
    );
  const reached = (each: PrintLayout) =>
    printing(each).filter(
      ({ minQuantity }) => minQuantity !== undefined && minQuantity <= quantity,
    );

  const pieces = `Với ${formatNumber(quantity)} cái`;
  const here = reached(layout);
  if (here.length)
    return `${pieces} in ${within(layout)}, nên chọn ${either(here.map(doing))}${daysOf(here)}.`;

  const from = printing(layout).map(({ minQuantity }) => minQuantity);
  if (!from.length || from.includes(undefined)) return null;
  const begins = `In ${within(layout)} nên đặt từ ${formatNumber(Math.min(...from.flatMap((each) => each ?? [])))} cái.`;
  const instead = LAYOUTS.find((each) => reached(each).length);
  if (!instead) return begins;
  const methods = reached(instead);
  return `${begins} ${pieces}, nên chọn ${either(methods.map(doing))} ${within(instead)}${daysOf(methods)}.`;
}
