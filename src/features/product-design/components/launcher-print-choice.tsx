"use client";

import Link from "next/link";
import { ArrowLeft } from "lucide-react";
import { useMemo, useState } from "react";

import { Button } from "@/components/ui/button";
import { RadioGroup } from "@/components/ui/radio-group";
import { cn } from "@/lib/cn";

import type { CustomizationTemplate } from "../engine/template/schema";
import { cupView } from "../cup-view";
import { printCoverage } from "../print-coverage";
import { optionKey, PRINT_CHOICE_LABELS as L, printChoiceText } from "../print-labels";
import type { PrintOption } from "../print-option-schema";
import { CupCoverageFigure } from "./cup-coverage-figure";
import { LauncherPrintOptionCard } from "./launcher-print-option-card";
import { PrintCoverageFigure } from "./print-coverage-figure";

/**
 * The launcher's step before the draft is made (FE-02 §A2, SF-2): the variant offers several print choices and the
 * customer picks one. Each card shows this product unrolled with what that choice prints, so the difference between
 * "one side" and "all round" is seen, not read. "Bắt đầu thiết kế" starts the draft (document v2) with the choice.
 */
export function LauncherPrintChoice({
  options,
  template,
  productTitle,
  sku,
  backHref,
  onPick,
}: {
  options: readonly PrintOption[];
  template: CustomizationTemplate;
  productTitle: string;
  sku: string;
  backHref: string;
  onPick: (option: PrintOption) => void;
}) {
  const [picked, setPicked] = useState<PrintOption | null>(null);
  const cup = template.model.kind === "parametric-cup";
  // What each choice prints, drawn once per option: a cup as the cup itself, a bag as its faces unrolled.
  const figures = useMemo(() => {
    const model = template.model;
    return new Map(
      options.map((option) => {
        const key = optionKey(option);
        if (model.kind === "parametric-cup") {
          const view = cupView(model, option);
          return [
            key,
            (label: string, active: boolean) => (
              <CupCoverageFigure view={view} label={label} active={active} />
            ),
          ];
        }
        const faces = printCoverage(template, option);
        return [
          key,
          (label: string, active: boolean) => (
            <PrintCoverageFigure faces={faces} label={label} active={active} />
          ),
        ];
      }),
    );
  }, [options, template]);
  const pickedKey = picked ? optionKey(picked) : null;

  return (
    <div className="flex w-full flex-col gap-6 pb-28 sm:pb-0">
      <Link
        href={backHref}
        className="text-ink-secondary hover:text-ink-primary focus-visible:ring-accent inline-flex min-h-11 w-fit items-center gap-1.5 rounded-[var(--r-md)] text-sm font-medium focus-visible:ring-2 focus-visible:outline-none"
      >
        <ArrowLeft className="size-4" aria-hidden />
        {L.backToProduct}
      </Link>

      <div className="flex max-w-2xl flex-col gap-2">
        <h1 className="font-display text-ink-primary text-2xl font-semibold tracking-tight sm:text-3xl">
          {L.launcherTitle}
        </h1>
        <p className="text-ink-primary text-base font-medium">
          {productTitle}{" "}
          <span className="text-ink-tertiary font-mono text-sm font-normal">{sku}</span>
        </p>
        <p className="text-ink-secondary text-sm">{L.launcherDescription}</p>
      </div>

      <RadioGroup
        aria-label={L.pickTitle}
        value={pickedKey ?? ""}
        onValueChange={(key) =>
          setPicked(options.find((option) => optionKey(option) === key) ?? null)
        }
        className={cn(
          "grid gap-3",
          options.length === 2 ? "sm:grid-cols-2" : "sm:grid-cols-2 lg:grid-cols-3",
        )}
      >
        {options.map((option) => (
          <LauncherPrintOptionCard
            key={optionKey(option)}
            option={option}
            figure={(label) =>
              figures.get(optionKey(option))?.(label, pickedKey === optionKey(option))
            }
            cup={cup}
            chosen={pickedKey === optionKey(option)}
          />
        ))}
      </RadioGroup>

      <div className="border-border-default bg-bg-surface fixed inset-x-0 bottom-0 z-[var(--z-sticky)] border-t p-4 shadow-[var(--sh-md)] sm:static sm:z-auto sm:rounded-[var(--r-lg)] sm:border sm:shadow-[var(--sh-sm)]">
        <div className="mx-auto flex max-w-4xl flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
          <p className="text-ink-secondary text-sm" aria-live="polite">
            {picked
              ? L.picked(printChoiceText(picked.methodName, picked.printLayout))
              : L.pickPrompt}
          </p>
          <Button
            type="button"
            className="min-h-11 rounded-[var(--r-md)] px-6"
            disabled={picked === null}
            onClick={() => picked && onPick(picked)}
          >
            {L.start}
          </Button>
        </div>
      </div>
    </div>
  );
}
