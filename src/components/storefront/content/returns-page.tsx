import Link from "next/link";

import { cn } from "@/lib/cn";
import { FACTS } from "@/content/facts";
import { RETURN_OPENING, RETURNS } from "@/content/pages/returns";

import { DayLeaves } from "./day-leaves";
import { KeyFactRow } from "./key-facts";
import { openingHeight, paperButton } from "./opening";
import { contentContainer, ReadingStretch, UpdatedLine } from "./page-frame";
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
      <span id="thoi-han" className="absolute scroll-mt-[var(--header-h)]" />
      <header data-stop="" className="bg-print-brick text-stock-paper overflow-clip">
        <div
          className={cn(
            contentContainer,
            openingHeight,
            "grid grid-cols-[calc(25*var(--u))_1fr] items-center gap-x-14 py-8",
          )}
        >
          <div>
            <h1 className="heading-serif big:text-[4.75rem] big:leading-[5.375rem] text-[3.75rem] leading-[4.375rem]">
              {RETURNS.title}
            </h1>
            <p className="text-lead mt-5 text-pretty">{lead}</p>
            <Link href={action.href} className={cn(paperButton, "mt-7 h-11 text-[0.9375rem]")}>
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
      <ReadingStretch>
        {RETURNS.key ? <KeyFactRow facts={RETURNS.key} /> : null}
        <ReadingBody content={RETURNS} figures={{ "giao-thieu": <ShortfallFigure /> }} />
        <UpdatedLine date={RETURNS.updated} className={cn(contentContainer, "pb-10")} />
      </ReadingStretch>
    </div>
  );
}
