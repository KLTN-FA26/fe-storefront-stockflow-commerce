import Link from "next/link";

import { cn } from "@/lib/cn";
import { FACTS } from "@/content/facts";
import { RETURN_OPENING, RETURNS } from "@/content/pages/returns";

import { DayLeaves } from "./day-leaves";
import { KeyFactRow } from "./key-facts";
import { contentContainer, UpdatedLine } from "./page-frame";
import { ReadingBody } from "./reading-page";
import { ReturnFaults } from "./return-faults";
import { ShortfallFigure } from "./shortfall-figure";

/**
 * The returns page: how long, then for what, then how. The deadline is the picture of the page; the other figures and
 * the rules follow in the order a reader needs them.
 */
export function ReturnsPage() {
  const { lead, label, notes, action } = RETURN_OPENING;
  return (
    <div data-tone="brick" className="bg-bg-surface text-ink-primary">
      <header id="thoi-han" className="bg-print-brick text-stock-paper overflow-clip">
        <div
          className={cn(
            contentContainer,
            "grid min-h-[clamp(36rem,calc(100svh-var(--header-h)),46rem)] grid-cols-[25rem_1fr] items-center gap-x-14 py-8",
          )}
        >
          <div>
            <h1 className="heading-serif text-[3.75rem] leading-[4.375rem]">{RETURNS.title}</h1>
            <p className="text-lead mt-5 text-pretty">{lead}</p>
            <Link
              href={action.href}
              className="bg-stock-paper text-stock-ink hover:bg-stock-white focus-visible:ring-stock-paper mt-7 inline-flex h-11 items-center rounded-[var(--r-sm)] px-6 text-[0.9375rem] font-semibold transition-colors focus-visible:ring-2 focus-visible:ring-offset-2 focus-visible:outline-none"
            >
              {action.label}
            </Link>
            <div className="mt-8 space-y-2 text-[0.9375rem] leading-6">
              {notes.map((note) => (
                <p key={note} className="text-pretty">
                  {note}
                </p>
              ))}
            </div>
          </div>
          <DayLeaves days={FACTS.returnWindowDays} label={label} />
        </div>
      </header>
      <ReturnFaults />
      {RETURNS.key ? <KeyFactRow facts={RETURNS.key} /> : null}
      <ReadingBody content={RETURNS} figures={{ "giao-thieu": <ShortfallFigure /> }} />
      <UpdatedLine date={RETURNS.updated} className={cn(contentContainer, "pb-10")} />
    </div>
  );
}
