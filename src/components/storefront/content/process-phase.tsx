import { cn } from "@/lib/cn";

import { Thing } from "./process-things";
import { RichText } from "./rich-text";

import type { ProcessPhase as Phase, ProcessStep, ProcessThing } from "@/content/types";

/** How wide each thing stands beside its step. */
const WIDTHS: Readonly<Record<ProcessThing, string>> = {
  file: "w-[17rem]",
  contract: "w-[13.5rem]",
  sheet: "w-[25rem]",
  cup: "w-[13rem]",
  carton: "w-[19rem]",
  truck: "w-[34rem]",
};

/** One step: what is done and by whom, its deadline and what the customer gets; on the line, what the order is now. */
function Step({ step, number }: { step: ProcessStep; number: number }) {
  return (
    <li
      id={step.id}
      className="border-stock-paper/25 grid scroll-mt-[var(--header-h)] grid-cols-12 items-center gap-x-6 border-t py-9 first:border-t-0"
    >
      <div className="col-span-7 grid grid-cols-[4.5rem_1fr]">
        <span
          aria-hidden="true"
          className="heading-serif text-print-pale text-[3rem] leading-[3rem] tabular-nums"
        >
          {number}
        </span>
        <div>
          <h3 className="text-[1.375rem] leading-8 font-semibold">
            <span className="sr-only">Bước {number}:</span> {step.title}
          </h3>
          <p className="text-read mt-2 text-pretty">
            <RichText text={step.who} />
          </p>
          <dl className="mt-4 space-y-1.5 text-[0.9375rem] leading-6">
            {step.yours ? (
              <div>
                <dt className="sr-only">Phần của bạn</dt>
                <dd className="text-print-pale font-semibold">Bạn cần làm</dd>
              </div>
            ) : null}
            <Fact label="Thời hạn" text={step.when} />
            <Fact label="Bạn nhận được" text={step.get} />
          </dl>
        </div>
      </div>
      {step.thing ? (
        <div className="relative col-span-5 h-full min-h-[15rem]">
          {/* The line runs 12.5rem from the right edge of the page's column. */}
          <Thing
            thing={step.thing}
            className={cn(
              "absolute top-1/2 right-[12.5rem] translate-x-1/2 -translate-y-1/2",
              WIDTHS[step.thing],
            )}
          />
        </div>
      ) : null}
    </li>
  );
}

function Fact({ label, text }: { label: string; text: string | undefined }) {
  if (!text) return null;
  return (
    <div className="grid grid-cols-[8.5rem_1fr]">
      <dt className="text-stock-paper/80">{label}</dt>
      <dd>
        <RichText text={text} />
      </dd>
    </div>
  );
}

/** A stretch of the order: its name and its steps. */
export function ProcessPhase({ phase, id, from }: { phase: Phase; id: string; from: number }) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className="scroll-mt-[var(--header-h)] pt-14">
      <h2 id={`${id}-title`} className="heading-serif text-[2.875rem] leading-[3.375rem]">
        {phase.title}
      </h2>
      <ol start={from} className="mt-2">
        {phase.steps.map((step, index) => (
          <Step key={step.id} step={step} number={from + index} />
        ))}
      </ol>
    </section>
  );
}
