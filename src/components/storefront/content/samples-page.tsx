import Image from "next/image";

import { cn } from "@/lib/cn";
import { PRINT_SAMPLES, SAMPLE_ROUNDS } from "@/content/pages/print-samples";

import { Opening, openingTitle } from "./opening";
import { ReadingStretch, ClosingLinks } from "./page-frame";
import { ReadingBody } from "./reading-page";

import type { CSSProperties } from "react";

const SHEETS = [
  {
    src: "/print/proof-1.webp",
    place:
      "left-[calc(2.75*var(--u))] top-[calc(3.75*var(--u))] w-[calc(23.5*var(--u))] -rotate-[4deg]",
  },
  {
    src: "/print/proof-2.webp",
    place: "right-0 top-[calc(2*var(--u))] w-[calc(26*var(--u))] rotate-[2deg]",
  },
] as const;

const SHEET = { width: 1240, height: 1600, priority: true, sizes: "35rem" } as const;
const cast = "h-auto w-full [filter:drop-shadow(var(--sh-leaf))]";
const PULL = { "--m-wait": "300ms", "--m-pass": "1300ms" } as CSSProperties;

/**
 * The sample page: the two free rounds as two sheets off the press, the first sent back, the second approved. The
 * second one is printed as the page opens.
 */
export function PrintSamplesPage() {
  const { title, updated } = PRINT_SAMPLES;
  return (
    <div data-ground="wine" className="bg-bg-surface text-ink-primary">
      <Opening
        ground="bg-ground-wine text-stock-paper [--accent:var(--stock-paper)]"
        className="grid grid-cols-12 gap-x-6"
      >
        <div className="col-span-4 self-center py-10 pr-4">
          <h1 className={openingTitle}>{title}</h1>
          <p className="heading-serif text-print-pale mt-6 text-[length:calc(2.5*var(--u))] leading-[calc(3*var(--u))]">
            {SAMPLE_ROUNDS.free}
          </p>
          <p className="text-lead mt-4 text-pretty">{SAMPLE_ROUNDS.lead}</p>
        </div>
        <ol className="relative col-span-8">
          {SAMPLE_ROUNDS.sheets.map((sheet, index) => (
            <li key={sheet.round} className={cn("absolute", SHEETS[index]?.place)}>
              {index === 1 ? (
                <Image src="/print/proof-2-paper.webp" alt="" {...SHEET} className={cast} />
              ) : null}
              <Image
                src={SHEETS[index]?.src ?? ""}
                alt={sheet.alt}
                {...SHEET}
                className={index === 1 ? "m-ink-down absolute inset-0 h-auto w-full" : cast}
                style={PULL}
              />
              <p
                className={cn(
                  "text-stock-white absolute px-6 py-3 [filter:drop-shadow(var(--sh-leaf))]",
                  index === 0
                    ? "bg-stock-ink top-[calc(2.75*var(--u))] left-[calc(-2*var(--u))]"
                    : "bg-ground-moss top-[calc(2.75*var(--u))] right-[calc(-1.5*var(--u))]",
                )}
              >
                <span className="block text-[0.9375rem] leading-6">{sheet.round}</span>
                <span className="heading-serif block text-[length:calc(2*var(--u))] leading-[calc(2.5*var(--u))]">
                  {sheet.answer}
                </span>
              </p>
            </li>
          ))}
        </ol>
      </Opening>
      <ReadingStretch>
        <ReadingBody content={PRINT_SAMPLES} />
      </ReadingStretch>
      <ClosingLinks links={PRINT_SAMPLES.related} updated={updated} />
    </div>
  );
}
