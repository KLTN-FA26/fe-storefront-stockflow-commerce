import { Fragment } from "react";

import { cn } from "@/lib/cn";

import { RichText } from "../rich-text";
import css from "./windows.module.css";

import type { OrderStep } from "@/content/pages/order-process";

export const YOURS = "Quý khách";
export const OURS = "Chúng tôi";
export const doer = "text-sub text-print-pale font-semibold";

/** One step: its name, a sentence and its deadline. In a narrow window it also says whose turn it is where that changes. */
export function Step({
  step,
  number,
  place,
  before,
}: {
  step: OrderStep;
  number: number;
  place: string;
  before?: OrderStep | undefined;
}) {
  // What a step depends on is told apart from its name, and never broken off from it in the middle.
  const [name, ...given] = step.title.split(/ (?=\()/);
  const turn = !before || Boolean(before.yours) !== Boolean(step.yours);
  return (
    <li
      id={step.id}
      className={cn(
        "scroll-mt-[var(--header-h)]",
        css.step,
        step.yours ? css.yours : css.ours,
        before && turn && css.crossed,
      )}
      style={{ gridArea: place }}
    >
      {before && turn ? (
        <svg
          aria-hidden="true"
          viewBox="0 0 100 40"
          preserveAspectRatio="none"
          className={cn(css.crossing, "lg:hidden")}
        >
          <path d="M0 0C0 30 100 10 100 40" vectorEffect="non-scaling-stroke" />
        </svg>
      ) : null}
      {turn ? (
        <p aria-hidden="true" className={cn(doer, "mb-2 lg:hidden")}>
          {step.yours ? YOURS : OURS}
        </p>
      ) : null}
      <h3 className="heading-page text-section flex gap-x-[0.5em]">
        <span aria-hidden="true" className="text-print-pale tabular-nums">
          {number}
        </span>
        <span>
          <span className="sr-only">Bước {number}:</span> {name}
          {given.map((when) => (
            <Fragment key={when}>
              {" "}
              <span className="inline-block font-normal">{when}</span>
            </Fragment>
          ))}
        </span>
      </h3>
      {step.yours ? <p className="sr-only">{YOURS} thực hiện</p> : null}
      <div className="text-read mt-1.5 space-y-1 text-pretty">
        <p>
          <RichText text={step.says} />
        </p>
        {step.when ? <p className="font-semibold">{step.when}</p> : null}
        {step.get ? (
          <p>
            <RichText text={step.get} />
          </p>
        ) : null}
      </div>
    </li>
  );
}
