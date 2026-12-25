import { ORDER_PROCESS, type OrderThing } from "@/content/pages/order-process";
import { cn } from "@/lib/cn";

import { Opening, openingTitle } from "../opening";
import { RichText } from "../rich-text";
import { DesignFile, Proof } from "./artwork";
import { Contract } from "./contract";
import { PrintedCup } from "./cup";
import { Carton, Truck } from "./goods";
import css from "./opening.module.css";
import { ACROSS, SHELF, STAGE } from "./way";

import type { CSSProperties, ReactNode } from "react";

/** Where a thing stands on the stage, in its units: from the left, how wide, and how much of its picture lies lower. */
interface Place {
  x: number;
  w: number;
  under?: number;
  /** How far the shade at its foot begins from its sides; the rendered ones bring their own. */
  foot?: string;
  round?: boolean;
  picture: ReactNode;
}
const PLACES: Readonly<Record<OrderThing, Place>> = {
  file: { x: 2.9, w: 9.5, foot: "-6%", picture: <DesignFile /> },
  contract: { x: 13.9, w: 8.9, foot: "-3%", picture: <Contract /> },
  proof: { x: 23.7, w: 11.5, foot: "9%", picture: <Proof /> },
  cup: {
    x: 39.9,
    w: 9.3,
    under: 0.87,
    foot: "20%",
    round: true,
    picture: <PrintedCup side="front" first />,
  },
  carton: {
    x: 48,
    w: 12.4,
    under: 1.02,
    picture: <Carton first />,
  },
  truck: {
    x: 59.1,
    w: 25,
    under: 0.93,
    picture: <Truck first />,
  },
};

function Shelf({
  who,
  steps,
  things,
  height,
  className,
}: {
  who: string;
  /** How many of the steps are theirs. */
  steps: number;
  things: typeof ORDER_PROCESS.things;
  height: number;
  className?: string;
}) {
  return (
    <>
      <p className={cn("heading-page text-chapter text-print-pale mt-10", css.who, className)}>
        {who} <span className="text-stock-paper font-normal">{steps} bước</span>
      </p>
      <ul className={cn("mt-6 flex items-end gap-x-3 sm:gap-x-8 lg:contents", css.things)}>
        {things.map(({ thing, label, step }) => {
          const { x, w, under = 0, foot, round, picture } = PLACES[thing];
          return (
            <li
              key={thing}
              className={cn("min-w-0", css.thing)}
              style={{ "--x": x, "--w": w, "--under": under, "--shelf": height } as CSSProperties}
            >
              <a href={`#${step}`} className="group block rounded-[var(--r-sm)]">
                {foot ? (
                  <span
                    aria-hidden="true"
                    className={cn(css.foot, round && css.round)}
                    style={{ "--in": foot } as CSSProperties}
                  />
                ) : null}
                <span
                  className={cn(
                    "relative block origin-bottom transition-transform duration-300 ease-out group-hover:scale-[1.03] group-focus-visible:scale-[1.03]",
                    css.body,
                  )}
                >
                  {picture}
                </span>
                <span
                  className={cn(
                    "text-support relative block text-center font-medium whitespace-nowrap underline-offset-4 group-hover:underline",
                    css.name,
                  )}
                >
                  {label}
                </span>
              </a>
            </li>
          );
        })}
      </ul>
    </>
  );
}

/**
 * The whole way at a glance: the line runs high while the order waits for the customer and low while the company works,
 * and what the order is at each time stands on it.
 */
export function OpeningStage() {
  const { title, summary, things, phases } = ORDER_PROCESS;
  const steps = phases.flatMap((phase) => phase.steps);
  const yours = steps.filter((step) => step.yours).length;
  return (
    <Opening tone="indigo" className="py-10 lg:static lg:py-0">
      <div className={css.stage}>
        <svg
          aria-hidden="true"
          viewBox={`0 0 ${STAGE.wide} ${STAGE.high}`}
          className={cn(css.line, css.drawn)}
        >
          <path d={ACROSS} />
        </svg>
        <div className={css.title}>
          <h1 className={openingTitle}>{title}</h1>
          <p className="text-lead mt-4 max-w-[33rem] text-balance">
            <RichText text={summary} />
          </p>
        </div>
        <Shelf
          who="Quý khách"
          steps={yours}
          things={things.slice(0, 3)}
          height={SHELF.yours}
          className="lg:top-[calc(24*var(--s))] lg:left-[calc(50%-40*var(--u))] lg:mt-0"
        />
        <Shelf
          who="Chúng tôi"
          steps={steps.length - yours}
          things={things.slice(3)}
          height={SHELF.ours}
          className="lg:top-[calc(32.3*var(--s))] lg:right-[calc(100%-38*var(--s))] lg:mt-0"
        />
      </div>
    </Opening>
  );
}
