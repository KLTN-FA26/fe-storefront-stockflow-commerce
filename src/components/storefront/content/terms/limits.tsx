import { onTone } from "@/constants/tones";
import { TERMS } from "@/content/pages/terms";
import { cn } from "@/lib/cn";

import { contentContainer } from "../page-frame";
import { Unbroken } from "../unbroken";

const { id, title, items } = TERMS.limits;

/** The longer a time, the larger its figure: in the page's unit, 5.7 for three days and 14.2 for thirty. */
function sizeOf(days: number) {
  const size = 3.65 * days ** 0.4;
  return `max(${(size / 2).toFixed(2)}rem, calc(${size.toFixed(2)} * var(--u)))`;
}

/** A figure over its words. Both rows of the grid are the cell's own, so in a row figures stand on one line. */
const cell = "row-span-2 grid grid-rows-subgrid max-lg:pt-5";

/** Every time that runs in an order, in the order it meets them. A figure begins the sentence that goes on under it. */
export function Limits() {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-ten`}
      data-head="coffee"
      {...onTone("coffee")}
      className="bg-bg-surface text-ink-primary scroll-mt-[var(--header-h)] overflow-clip"
    >
      <div
        className={cn(
          contentContainer,
          "page-screen grid content-evenly gap-x-[calc(2.4*var(--u))] gap-y-[max(0.75rem,calc(0.9*var(--u)))] py-[max(1.5rem,calc(1.6*var(--u)))] sm:grid-cols-2 lg:grid-cols-4",
        )}
      >
        <div className={cell}>
          <h2
            id={`${id}-ten`}
            className="heading-page self-end text-[length:max(2.25rem,calc(4.1*var(--u)))] leading-[0.72] whitespace-nowrap"
          >
            {title}
          </h2>
        </div>
        <ul className="contents">
          {items.map(({ days, text }) => (
            <li key={text} className={cell}>
              <p
                className="heading-page text-print-pale -ml-[0.05em] self-end leading-[0.72] tabular-nums"
                style={{ fontSize: sizeOf(days) }}
              >
                {days}
              </p>
              <p className="text-lead text-pretty">
                <Unbroken text={text} />
              </p>
            </li>
          ))}
        </ul>
      </div>
    </section>
  );
}
