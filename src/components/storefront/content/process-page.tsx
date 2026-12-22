import { cn } from "@/lib/cn";
import { ORDER_PROCESS } from "@/content/pages/order-process";

import { ContentBlocks } from "./content-blocks";
import { ContentSection } from "./content-section";
import { Opening, openingTitle } from "./opening";
import { contentContainer, ReadingStretch, RelatedLinks, UpdatedLine } from "./page-frame";
import { ProcessPhase } from "./process-phase";
import { Thing } from "./process-things";

import type { ProcessThing } from "@/content/types";

/** Where each thing hangs on the line of the opening, on a stage 80 units wide and 26 high (`--u`). */
const STOPS: Readonly<Record<ProcessThing, { left: number; top: number; width: number }>> = {
  file: { left: -1.4, top: 5, width: 11.5 },
  contract: { left: 12, top: 9, width: 8.25 },
  sheet: { left: 22, top: 10, width: 15 },
  cup: { left: 38.5, top: 4.75, width: 8.75 },
  carton: { left: 49, top: 4, width: 10.5 },
  truck: { left: 60, top: -1.5, width: 25 },
};

const units = (value: number) => `calc(${value} * var(--u))`;

function placed(thing: ProcessThing) {
  const { left, top, width } = STOPS[thing];
  return { left: units(left), top: units(top), width: units(width) };
}

/** The stretch of the line in the opening; it leaves the stage where the line of the steps begins. */
const LINE =
  "M-640 250C-400 300-160 170 60 185S250 262 400 258 560 190 660 165 780 150 860 150 1330 60 1330 210 1080 270 1080 390V440";

/**
 * The process page: one line runs from the title to the last step, and what hangs on it is the order itself, as a
 * file, a signed page, a sheet, a cup, a carton and a truck. The line is drawn through them as the page opens. The opening is the whole way at a glance; each thing
 * leads to its step.
 */
export function ProcessPage() {
  const { title, summary, phases, sections, related, updated } = ORDER_PROCESS;
  const steps = phases.flatMap((phase) => phase.steps);
  return (
    <div data-tone="indigo" className="bg-bg-surface text-ink-primary">
      <div className="bg-print-indigo text-stock-paper [--accent:var(--stock-paper)]">
        <Opening ground="" className="flex flex-col justify-between">
          <div className="grid grid-cols-12 gap-x-6 pt-10">
            <h1 className={cn(openingTitle, "col-span-5")}>{title}</h1>
            <p className="text-lead col-span-6 pt-3 text-pretty">{summary[0]}</p>
          </div>
          <nav aria-label="Các bước chính" className="relative h-[calc(26*var(--u))]">
            <svg
              aria-hidden="true"
              viewBox="0 0 1280 416"
              className="absolute top-0 left-0 h-[calc(26*var(--u))] w-[calc(80*var(--u))] overflow-visible"
            >
              <path
                d={LINE}
                pathLength={1}
                strokeDasharray="1"
                fill="none"
                stroke="var(--print-pale)"
                strokeWidth="10"
                className="m-draw [--m-pass:2200ms] [--m-undrawn:0.8]"
              />
            </svg>
            <ol>
              {steps.map((step) =>
                step.thing ? (
                  <li key={step.id} className="absolute" style={placed(step.thing)}>
                    <a
                      href={`#${step.id}`}
                      className="focus-visible:ring-stock-paper group block rounded-[var(--r-sm)] text-center focus-visible:ring-2 focus-visible:ring-offset-4 focus-visible:outline-none"
                    >
                      <Thing thing={step.thing} className="w-full" />
                      <span className="mt-3 block text-base font-semibold whitespace-nowrap underline-offset-4 group-hover:underline">
                        {step.short}
                      </span>
                    </a>
                  </li>
                ) : null,
              )}
            </ol>
          </nav>
        </Opening>
        <div className={cn(contentContainer, "relative")}>
          <span
            aria-hidden="true"
            className="bg-print-pale absolute top-0 bottom-32 left-[calc(var(--page-x)+67.5*var(--u))] w-[0.625rem] -translate-x-1/2 rounded-b-full max-[85rem]:hidden"
          />
          {phases.map((phase, index) => (
            <ProcessPhase
              key={phase.title}
              phase={phase}
              id={`giai-doan-${index + 1}`}
              from={
                1 + phases.slice(0, index).reduce((sum, { steps: past }) => sum + past.length, 0)
              }
            />
          ))}
        </div>
      </div>
      <ReadingStretch>
        <div className={cn(contentContainer, "pt-16 pb-20")}>
          {sections.map((section, index) => (
            <ContentSection
              key={section.id}
              id={section.id}
              title={section.title}
              plain={index === 0}
            >
              <ContentBlocks blocks={section.blocks} />
            </ContentSection>
          ))}
        </div>
        <RelatedLinks links={related} />
        <UpdatedLine date={updated} className={cn(contentContainer, "pb-10")} />
      </ReadingStretch>
    </div>
  );
}
