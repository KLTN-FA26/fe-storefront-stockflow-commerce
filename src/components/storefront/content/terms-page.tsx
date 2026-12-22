import { cn } from "@/lib/cn";
import { TERMS } from "@/content/pages/terms";

import { Opening, openingTitle } from "./opening";
import { contentContainer, UpdatedLine } from "./page-frame";
import { ReadingBody, type SlotRenderer } from "./reading-page";
import { RichText } from "./rich-text";

/** "6 tháng" as its figure and its unit; "±5%" is one figure. */
function parts(value: string): readonly [figure: string, unit: string] {
  const [figure = value, ...unit] = value.split(" ");
  return [figure, unit.join(" ")];
}

/** The terms: the four figures every contract carries, set as large as they matter, then the clauses in plain words. */
export function TermsPage({ slots }: { slots: Readonly<Record<string, SlotRenderer>> }) {
  const { key, title, summary, updated } = TERMS;
  return (
    <div data-tone="coffee" className="bg-bg-surface text-ink-primary">
      <Opening
        id={key?.id ?? "dieu-khoan-in-san"}
        ground="bg-print-coffee text-stock-paper [--accent:var(--stock-paper)]"
        className="grid grid-cols-12 items-center gap-x-6 py-8"
      >
        <div className="col-span-4 self-start pt-6 pr-6">
          <h1 className={openingTitle}>{title}</h1>
          <p className="text-lead mt-5 text-pretty">{summary[0]}</p>
        </div>
        <section aria-label={key?.title} className="col-span-8">
          <ul>
            {key?.items.map((item) => {
              const [figure, unit] = parts(item.value);
              return (
                <li
                  key={item.label}
                  className="border-stock-paper/30 grid grid-cols-[23rem_1fr] items-center border-t first:border-t-0"
                >
                  <p className="heading-serif text-print-pale whitespace-nowrap">
                    <span className="text-[7.5rem] leading-[8.5rem] tabular-nums">{figure}</span>
                    {unit ? <span className="ml-3 text-[3rem]">{unit}</span> : null}
                  </p>
                  <div>
                    <p className="text-xl leading-7 font-semibold">{item.label}</p>
                    {item.note ? (
                      <p className="mt-1 text-[0.9375rem] leading-6 text-pretty">
                        <RichText text={item.note} />
                      </p>
                    ) : null}
                  </div>
                </li>
              );
            })}
          </ul>
        </section>
      </Opening>
      <ReadingBody content={TERMS} slots={slots} />
      <UpdatedLine date={updated} className={cn(contentContainer, "pb-10")} />
    </div>
  );
}
