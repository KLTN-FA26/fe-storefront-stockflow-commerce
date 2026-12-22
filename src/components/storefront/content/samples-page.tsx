import Image from "next/image";

import { cn } from "@/lib/cn";
import { PRINT_SAMPLES, SAMPLE_ROUNDS } from "@/content/pages/print-samples";

import { Opening, openingTitle } from "./opening";
import { contentContainer, UpdatedLine } from "./page-frame";
import { ReadingBody } from "./reading-page";

const SHEETS = [
  { src: "/print/proof-1.webp", place: "left-0 top-14 w-[24.5rem] -rotate-[4deg]" },
  { src: "/print/proof-2.webp", place: "right-0 top-8 w-[27rem] rotate-[2deg]" },
] as const;

/** The sample page: the two free rounds as two sheets off the press, the first sent back, the second approved. */
export function PrintSamplesPage() {
  const { title, updated } = PRINT_SAMPLES;
  return (
    <div data-tone="wine" className="bg-bg-surface text-ink-primary">
      <Opening
        ground="bg-ground-wine text-stock-paper [--accent:var(--stock-paper)]"
        className="grid grid-cols-12 gap-x-6"
      >
        <div className="col-span-4 self-center py-10 pr-4">
          <h1 className={openingTitle}>{title}</h1>
          <p className="heading-serif text-print-pale mt-6 text-[2.5rem] leading-[3rem]">
            {SAMPLE_ROUNDS.free}
          </p>
          <p className="text-lead mt-4 text-pretty">{SAMPLE_ROUNDS.lead}</p>
        </div>
        <ol className="relative col-span-8">
          {SAMPLE_ROUNDS.sheets.map((sheet, index) => (
            <li key={sheet.round} className={cn("absolute", SHEETS[index]?.place)}>
              <Image
                src={SHEETS[index]?.src ?? ""}
                alt={sheet.alt}
                width={1240}
                height={1600}
                priority
                sizes="27rem"
                className="h-auto w-full [filter:drop-shadow(var(--sh-leaf))]"
              />
              <p
                className={cn(
                  "text-stock-white absolute px-6 py-3 [filter:drop-shadow(var(--sh-leaf))]",
                  index === 0
                    ? "bg-stock-ink top-[2.75rem] -left-8"
                    : "bg-ground-moss top-[2.75rem] -right-6",
                )}
              >
                <span className="block text-[0.9375rem] leading-6">{sheet.round}</span>
                <span className="heading-serif block text-[2rem] leading-[2.5rem]">
                  {sheet.answer}
                </span>
              </p>
            </li>
          ))}
        </ol>
      </Opening>
      <ReadingBody content={PRINT_SAMPLES} />
      <UpdatedLine date={updated} className={cn(contentContainer, "pb-10")} />
    </div>
  );
}
