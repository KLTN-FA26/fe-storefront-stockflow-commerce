import { cn } from "@/lib/cn";
import { TERMS } from "@/content/pages/terms";

import { Opening, openingTitle } from "./opening";
import { contentContainer, ReadingStretch, UpdatedLine } from "./page-frame";
import { ReadingBody, type SlotRenderer } from "./reading-page";
import { RichText } from "./rich-text";

/** "6 tháng" as its figure and its unit; "±5%" is one figure. */
function parts(value: string): readonly [figure: string, unit: string] {
  const [figure = value, ...unit] = value.split(" ");
  return [figure, unit.join(" ")];
}

/** The terms: the four figures every contract carries, set as large as they matter and ruled off as the page
 * opens, then the clauses in plain words. */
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
            {key?.items.map((item, index) => {
              const [figure, unit] = parts(item.value);
              return (
                <li
                  key={item.label}
                  className="relative grid grid-cols-[calc(23*var(--u))_1fr] items-center"
                >
                  {index > 0 ? (
                    <span
                      aria-hidden="true"
                      className="m-ruled bg-stock-paper/30 absolute inset-x-0 top-0 h-px"
                      style={{ ["--m-wait" as string]: `${index * 200}ms` }}
                    />
                  ) : null}
                  <p className="heading-serif text-print-pale whitespace-nowrap">
                    <span className="text-[length:calc(7.5*var(--u))] leading-[calc(8.5*var(--u))] tabular-nums">
                      {figure}
                    </span>
                    {unit ? (
                      <span className="ml-3 text-[length:calc(3*var(--u))]">{unit}</span>
                    ) : null}
                  </p>
                  <div>
                    <p className="big:text-2xl big:leading-8 text-xl leading-7 font-semibold">
                      {item.label}
                    </p>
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
      <ReadingStretch>
        <ReadingBody content={TERMS} slots={slots} />
        <UpdatedLine date={updated} className={cn(contentContainer, "pb-10")} />
      </ReadingStretch>
    </div>
  );
}
