"use client";

import { Check } from "lucide-react";
import type { ReactNode } from "react";

import { cn } from "@/lib/cn";
import { printLayoutName } from "@/lib/domain/print-layout";

import type { ProductKind } from "../engine/template/schema";
import { coverageText, optionKey, PRINT_CHOICE_LABELS as L } from "../print-labels";
import type { PrintOption } from "../print-option-schema";
import { RadioCard } from "./studio/radio-card";

function Fact({ term, value }: { term: string; value: string }) {
  return (
    <div className="flex min-w-0 flex-col gap-0.5">
      <dt className="text-ink-tertiary text-xs">{term}</dt>
      <dd className="text-ink-primary text-sm font-medium tabular-nums">{value}</dd>
    </div>
  );
}

/**
 * One print choice on the launcher (SF-2): the product unrolled with what this choice prints filled in, the method
 * and its layout, where it prints in words, and the three facts a buyer weighs (colours, minimum, lead time). A fact
 * the back office has not declared reads "Hỏi Sale" rather than a guess.
 */
export function LauncherPrintOptionCard({
  option,
  figure,
  kind,
  chosen,
}: {
  option: PrintOption;
  /** Where it prints, drawn (`CupCoverageFigure` / `PrintCoverageFigure`), given the label below. */
  figure: (label: string) => ReactNode;
  kind: ProductKind;
  chosen: boolean;
}) {
  const where = coverageText(option, kind);
  const layout = printLayoutName(option.printLayout, kind);
  return (
    <RadioCard
      value={optionKey(option)}
      chosen={chosen}
      className={cn(
        "relative flex flex-col items-stretch overflow-hidden rounded-[var(--r-lg)] p-0 shadow-[var(--sh-sm)]",
        chosen && "ring-accent ring-1",
      )}
    >
      <div className="bg-bg-subtle border-border-default flex h-36 w-full items-center justify-center border-b px-4 py-3">
        {figure(L.figureLabel(`${option.methodName}, ${layout}`, where))}
      </div>
      <div className="flex w-full flex-1 flex-col gap-2 p-4">
        <div className="flex flex-col gap-0.5 pr-8">
          <span className="font-display text-ink-primary text-base leading-tight font-semibold">
            {option.methodName}
          </span>
          <span className="text-ink-secondary text-sm">{layout}</span>
        </div>
        <p className="text-ink-primary text-sm">{where}</p>
        {option.customerNote ? (
          <p className="text-ink-secondary text-sm">{option.customerNote}</p>
        ) : null}
        <dl className="border-border-default mt-auto grid grid-cols-3 gap-2 border-t pt-2">
          <Fact term={L.factColours} value={L.factColoursValue(option.maxColours)} />
          <Fact
            term={L.factMinimum}
            value={
              option.minOrderQuantity != null
                ? L.factMinimumValue(option.minOrderQuantity)
                : L.factUnknown
            }
          />
          <Fact
            term={L.factLead}
            value={
              option.leadTimeDays != null ? L.factLeadValue(option.leadTimeDays) : L.factUnknown
            }
          />
        </dl>
      </div>
      {chosen ? (
        <span
          aria-hidden
          className="bg-accent text-ink-inverse absolute top-3 right-3 flex size-6 items-center justify-center rounded-full"
        >
          <Check className="size-3.5" strokeWidth={3} />
        </span>
      ) : null}
    </RadioCard>
  );
}
