import { DESIGN_GUIDE } from "@/content/pages/design-guide";
import { cn } from "@/lib/cn";

import { Unbroken } from "../unbroken";
import { Sample } from "./sample";

/**
 * One range of hills across the window, out of the visitor's own print: as a picture of 72 DPI on the left and one of
 * 300 DPI on the right, both enlarged alike.
 */
export function Resolution() {
  const { title, note, pair } = DESIGN_GUIDE.resolution;
  return (
    <section
      id="do-phan-giai"
      aria-labelledby="do-phan-giai-title"
      className="page-screen grid scroll-mt-[var(--header-h)] grid-rows-[minmax(calc(20*var(--u)),1fr)_auto] [--u:calc((var(--page-w)-2*var(--page-x))/80)]"
    >
      <h2 id="do-phan-giai-title" className="sr-only">
        {title}
      </h2>
      <div
        data-head="tried"
        className="dark:bg-stock-white grid grid-cols-2 [@media(scripting:none)]:hidden"
      >
        {pair.map(({ dpi }, index) => (
          <div key={dpi} className="relative">
            {/* The left one reaches a point under the right one: no light between them. */}
            <Sample
              dpi={dpi}
              className={cn(
                "absolute inset-0 size-full",
                index === 0 && "w-[calc(100%+1px)] max-w-none [image-rendering:pixelated]",
              )}
            />
          </div>
        ))}
      </div>
      <div className="pt-[calc(0.8*var(--u))] pb-[calc(2.6*var(--u))] text-center">
        <p className="text-note mb-[calc(0.4*var(--u))]">{note}</p>
        <dl className="grid grid-cols-2">
          {pair.map(({ dpi, text }) => (
            <div key={dpi} className="px-[calc(2*var(--u))]">
              <dt className="heading-page text-figure whitespace-nowrap">{dpi} DPI</dt>
              <dd className="text-lead mx-auto mt-[calc(0.9*var(--u))] max-w-[calc(30*var(--u))] text-balance">
                <Unbroken text={text} />
              </dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
