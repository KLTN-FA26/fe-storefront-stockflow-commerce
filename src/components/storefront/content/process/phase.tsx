import { ORDER_PROCESS } from "@/content/pages/order-process";
import { cn } from "@/lib/cn";

import { contentContainer } from "../page-frame";
import { RichText } from "../rich-text";
import { DesignFile } from "./artwork";
import { Contract } from "./contract";
import { PrintedCup } from "./cup";
import { Carton, Truck } from "./goods";
import { doer, OURS, Step, YOURS } from "./step";
import { PIECES, WINDOW } from "./way";
import css from "./windows.module.css";

import type { CSSProperties, ReactNode } from "react";

/** A window: how high its rows are, as shares of it, where each step stands in them, and what the order is by then. */
interface Layout {
  /** How the line passes: the first phase it comes into from the right, the last it leaves to the right. */
  line?: string | undefined;
  rows: readonly number[];
  /** Row and column; the customer's column is the first, the company's the second. */
  steps: readonly string[];
  thing: ReactNode;
}

const LAYOUTS: readonly Layout[] = [
  {
    line: cn(css.comesIn, "[--corner:50%]"),
    rows: [0.25, 0.21, 0.24, 0.3],
    steps: ["2 / 1", "3 / 1", "4 / 1"],
    thing: (
      <div className="mt-12 ml-3 w-1/2 lg:absolute lg:right-[calc(50%-37.5*var(--u))] lg:bottom-[calc(0.105*var(--h))] lg:m-0 lg:w-[calc(23.5*var(--t))]">
        <DesignFile />
      </div>
    ),
  },
  {
    rows: [0.25, 0.27, 0.48],
    steps: ["2 / 1", "3 / 1"],
    thing: (
      <div className="lg:col-start-2 lg:row-span-3 lg:row-start-1 lg:pt-[calc(0.09*var(--h))]">
        <div className="relative w-1/2 lg:w-[calc(20*var(--t))]">
          <span aria-hidden="true" className={css.shade} />
          <Contract />
        </div>
        <p
          id={ORDER_PROCESS.verify.id}
          className="text-read mt-7 scroll-mt-[var(--header-h)] text-pretty"
        >
          <RichText text={ORDER_PROCESS.verify.text} />
        </p>
      </div>
    ),
  },
  {
    rows: [0.25, 0.1, 0.22, 0.43],
    steps: ["2 / 1 / span 2", "3 / 2", "4 / 2"],
    thing: (
      <div className="flex items-end lg:absolute lg:bottom-[calc(0.035*var(--h))] lg:left-[calc(50%-41.4*var(--u))]">
        <div className="w-1/3 lg:w-[calc(13*var(--t))] lg:shrink-0">
          <PrintedCup side="side" />
        </div>
        <div className="w-2/3 lg:-ml-[calc(2.6*var(--t))] lg:w-[calc(23.5*var(--t))] lg:shrink-0">
          <Carton />
        </div>
      </div>
    ),
  },
  {
    line: css.goesOut,
    rows: [0.25, 0.19, 0.2, 0.36],
    steps: ["2 / 1 / span 2", "2 / 2", "3 / 2", "4 / 1"],
    // Its wheels stand on the line, which runs out of the window under it.
    thing: (
      <div className="lg:absolute lg:right-[calc(50%-41.6*var(--u))] lg:bottom-[calc(0.0466*var(--h)-1.33*var(--t))] lg:w-[calc(36*var(--t))]">
        <Truck />
      </div>
    ),
  },
];

/** A stretch of the order, a window of its own: whose turn it is says the side the line runs on. */
export function Phase({ index, from }: { index: number; from: number }) {
  const { title, steps } = ORDER_PROCESS.phases[index]!;
  const { line, rows, steps: places, thing } = LAYOUTS[index]!;
  const id = `giai-doan-${index + 1}`;
  const heights = rows.map((share) => `minmax(calc(${share} * var(--h)), auto)`).join(" ");
  const column = cn(doer, "max-lg:hidden lg:row-start-1 lg:self-end lg:pb-3");
  return (
    <section
      id={id}
      data-stop=""
      aria-labelledby={`${id}-title`}
      className="page-screen relative scroll-mt-[var(--header-h)] overflow-clip"
    >
      <div
        className={cn(contentContainer, css.window, "relative py-12 max-lg:space-y-8 lg:py-0")}
        style={{ gridTemplateRows: heights } as CSSProperties}
      >
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${WINDOW.wide} ${WINDOW.high}`}
          preserveAspectRatio="none"
          className={cn(css.line, line ?? css.runsDown)}
        >
          <path d={PIECES[index]} />
        </svg>
        <h2
          id={`${id}-title`}
          className="heading-page text-chapter lg:col-start-1 lg:row-start-1 lg:pt-[calc(0.05*var(--h))] lg:whitespace-nowrap"
        >
          {title}
        </h2>
        <p className={cn(column, "lg:col-start-1")}>{YOURS}</p>
        {steps.every((step) => step.yours) ? null : (
          <p className={cn(column, "lg:col-start-2")}>{OURS}</p>
        )}
        <ol start={from} className="max-w-[36rem] lg:contents">
          {steps.map((step, i) => (
            <Step
              key={step.id}
              step={step}
              number={from + i}
              place={places[i]!}
              before={steps[i - 1]}
            />
          ))}
        </ol>
        {thing}
      </div>
    </section>
  );
}
