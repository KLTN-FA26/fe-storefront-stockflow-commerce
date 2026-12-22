import { cn } from "@/lib/cn";

import { Thing } from "./process-things";
import { RichText } from "./rich-text";

import type { ProcessPhase as Phase, ProcessStep, ProcessThing } from "@/content/types";

/** How wide each thing stands beside its step. */
const WIDTHS: Readonly<Record<ProcessThing, string>> = {
  file: "w-[clamp(12.5rem,34svh,18rem)]",
  contract: "w-[clamp(11.5rem,31svh,17rem)]",
  sheet: "w-[clamp(16rem,37svh,26rem)]",
  cup: "w-[clamp(7rem,16.5svh,11.5rem)]",
  carton: "w-[clamp(12rem,28svh,19rem)]",
  truck: "w-[clamp(26rem,64svh,34rem)]",
};

/** One step: what is done and by whom, its deadline and what the customer gets; on the line, what the order is now. */
function Step({ step, number }: { step: ProcessStep; number: number }) {
  return (
    <li
      id={step.id}
      className="border-stock-paper/25 grid grow scroll-mt-[var(--header-h)] grid-cols-12 content-center items-center gap-x-6 border-t py-3 first:border-t-0"
    >
      <div className={cn("grid grid-cols-[4.5rem_1fr]", step.thing ? "col-span-7" : "col-span-9")}>
        <span
          aria-hidden="true"
          className="heading-serif text-print-pale text-[3rem] leading-[2.5rem] tabular-nums"
        >
          {number}
        </span>
        <div className="max-w-[48rem]">
          <div className="flex items-baseline gap-x-5">
            <h3 className="text-[1.375rem] leading-8 font-semibold">
              <span className="sr-only">Bước {number}:</span> {step.title}
            </h3>
            {step.yours ? (
              <p className="text-print-pale text-[0.9375rem] font-semibold whitespace-nowrap">
                Bạn cần làm
              </p>
            ) : null}
          </div>
          <p className="text-read text-pretty">
            <RichText text={step.who} />
          </p>
          <dl className="mt-1.5 text-[0.9375rem] leading-6">
            <Fact label="Thời hạn" text={step.when} />
            <Fact label="Bạn nhận được" text={step.get} />
          </dl>
        </div>
      </div>
      {step.thing ? (
        <div className="relative col-span-5 h-full">
          {/* The line runs 12.5 units from the right edge of the page's column. */}
          <Thing
            thing={step.thing}
            className={cn(
              "absolute top-1/2 right-[calc(12.5*var(--u))] translate-x-1/2 -translate-y-1/2",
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
    <section
      id={id}
      data-stop=""
      aria-labelledby={`${id}-title`}
      className="page-screen flex scroll-mt-[var(--header-h)] flex-col pt-[clamp(1.25rem,4svh,3.5rem)] pb-[clamp(0.75rem,3svh,2.5rem)]"
    >
      <h2 id={`${id}-title`} className="heading-serif text-[2.875rem] leading-[3.375rem]">
        {phase.title}
      </h2>
      <ol start={from} className="mt-1 flex flex-1 flex-col">
        {phase.steps.map((step, index) => (
          <Step key={step.id} step={step} number={from + index} />
        ))}
      </ol>
    </section>
  );
}
