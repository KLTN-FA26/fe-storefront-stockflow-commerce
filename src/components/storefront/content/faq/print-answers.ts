import { PRINT_QUESTIONS, type Faq, type FaqItem } from "@/content/pages/faq";
import { lowerFirst, oneSidedGoods } from "@/features/site-info/selectors";
import { formatNumber } from "@/lib/format";

import type { PrintFacts, PrintMethod } from "@/features/site-info/types";

const listed = (names: readonly string[]) =>
  [names.slice(0, -1).join(", "), names.at(-1)].filter(Boolean).join(" và ");

/**
 * One figure of every method that has it, the smallest first: that one is the answer, and the others follow it in the
 * same sentence, methods with the same figure together. Null when no method declares it.
 */
function told(
  methods: readonly PrintMethod[],
  valueOf: (method: PrintMethod) => number | null,
  { unit, more = "" }: { unit: string; more?: string },
): Pick<FaqItem, "figure" | "point"> | null {
  const byValue = new Map<number, string[]>();
  for (const method of methods) {
    const value = valueOf(method);
    if (value !== null)
      byValue.set(value, [...(byValue.get(value) ?? []), lowerFirst(method.name)]);
  }
  const [least, ...others] = [...byValue].sort(([one], [other]) => one - other);
  if (!least) return null;
  const point = [
    `${more}với ${listed(least[1])}`,
    ...others.map(([value, names]) => `${formatNumber(value)} ${unit} với ${listed(names)}`),
  ].join(", ");
  return { figure: [`${formatNumber(least[0])} ${unit}`], point: `${point}.` };
}

/**
 * The smallest quantity is no help to somebody whose print goes round the cup: what the methods of that figure print on
 * one side only is said with it.
 */
function oneSideOnly({ methods, productTypes }: PrintFacts) {
  const least = Math.min(...methods.map(({ minOrderQuantity }) => minOrderQuantity ?? Infinity));
  return methods
    .filter(({ minOrderQuantity }) => minOrderQuantity === least)
    .flatMap((method) => {
      const goods = oneSidedGoods(productTypes, method);
      return goods ? [`${goods} ${lowerFirst(method.name)} chỉ in được một mặt. `] : [];
    })
    .join("");
}

/**
 * The questions with the figures staff keep in the print configuration: they change at runtime, so they are never typed
 * into the text. Without them (no back end, or none declared) an answer says what holds in any case.
 */
export function withPrintFacts(faq: Faq, facts: PrintFacts | null): Faq {
  const methods = facts?.methods ?? [];
  const least = told(methods, (method) => method.minOrderQuantity, { unit: "cái" });
  const days = told(methods, (method) => method.leadTimeDays, { unit: "ngày", more: "làm việc " });
  const answers: Record<string, Partial<FaqItem>> = {
    ...(least && { [PRINT_QUESTIONS.minimum]: { before: "Nên đặt từ", ...least } }),
    ...(days && { [PRINT_QUESTIONS.leadTime]: { before: "Khoảng", ...days } }),
  };
  const beforeText: Record<string, string> = {
    [PRINT_QUESTIONS.minimum]: facts && least ? oneSideOnly(facts) : "",
  };
  return {
    ...faq,
    groups: faq.groups.map((group) => ({
      ...group,
      items: group.items.map((item) => ({
        ...item,
        ...answers[item.id],
        a: `${beforeText[item.id] ?? ""}${item.a}`,
      })),
    })),
  };
}
