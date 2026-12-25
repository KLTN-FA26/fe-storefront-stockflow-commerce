"use client";

import { type CSSProperties, useState } from "react";

import { MATERIALS } from "@/content/pages/materials";
import { useHydrated } from "@/hooks/use-hydrated";
import { cn } from "@/lib/cn";

import { inkCalled, INKS } from "../../home/cup-demo-artwork";
import { tryPrint, useTriedPrint } from "../../home/tried-print";
import { DEEP, FRONT, FRONTS, TOP } from "./print-paths";
import css from "./print-run.module.css";
import stocks from "./stocks.module.css";

/** One pass of the press; without an ink of its own it is in the page's (globals.css, `--tried-ink`). */
interface Pass {
  id: number;
  ink?: string;
}
/** More than a hand picks before the first of them is through. */
const MOST = 4;

const worn = (ink: { colour: string; second: string }) =>
  ({ "--ink": ink.colour, "--second": ink.second }) as CSSProperties;

const wave = {
  "aria-hidden": true,
  className: css.wave,
  viewBox: `0 ${TOP.toFixed(1)} ${FRONT * FRONTS} ${DEEP.toFixed(1)}`,
} as const;

/** The print over the three stocks, each taking the ink in its own way (stocks.module.css). */
function Print() {
  return (["on-board", "on-kraft", "on-film"] as const).map((stock) => (
    <div key={stock} className={cn(stocks.field, stocks[stock])}>
      <svg {...wave}>
        {stock === "on-film" ? (
          <>
            <use href="#print-second" transform="translate(10 18)" className={css.under} />
            <use href="#print-white" className={stocks.white} />
          </>
        ) : null}
        <g className={stocks.inks}>
          <use href="#print-first" className={stocks.first} />
          <use href="#print-second" className={stocks.other} />
        </g>
      </svg>
    </div>
  ));
}

/**
 * The six inks to pick from, and the print in the one picked: it runs once from the left edge of the window to the
 * right, over the one before. The ink goes along to the other pages (home/tried-print.ts).
 */
export function PrintRun({ className }: { className?: string }) {
  const { ink } = useTriedPrint();
  const hydrated = useHydrated();
  const [passes, setPasses] = useState<readonly Pass[]>([{ id: 0 }]);
  const pick = (next: string) => {
    setPasses((before) => [
      ...before.map((pass) => ({ ink, ...pass })).slice(1 - MOST),
      { id: before.at(-1)!.id + 1, ink: next },
    ]);
    tryPrint({ ink: next });
  };
  // Until the page is awake it does not know which ink the visitor brought along (components/wear-tried.tsx).
  const known = cn(!hydrated && "[[data-tried=own]_&]:invisible");
  return (
    <>
      <fieldset className={cn("flex flex-col", className)}>
        <legend className="text-support float-left font-semibold">{MATERIALS.inks.title}</legend>
        <p aria-hidden="true" className={cn("heading-page text-section", known)}>
          {ink}
        </p>
        <div className={cn("mt-auto flex gap-x-3", css.patches, known)}>
          {INKS.map((each) => (
            <input
              key={each.name}
              type="radio"
              name="ink"
              value={each.name}
              aria-label={each.name}
              title={each.name}
              checked={each.name === ink}
              onChange={() => pick(each.name)}
              className={css.patch}
              style={worn(each)}
            />
          ))}
        </div>
      </fieldset>
      <div aria-hidden="true" className={css.press}>
        {passes.map((pass) => (
          <div key={pass.id} className={css.pass}>
            <div
              style={pass.ink ? worn(inkCalled(pass.ink)) : undefined}
              onAnimationEnd={() => setPasses((all) => all.filter(({ id }) => id >= pass.id))}
            >
              <Print />
            </div>
          </div>
        ))}
      </div>
    </>
  );
}
