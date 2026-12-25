import { onTone } from "@/constants/tones";
import { PRINT_SAMPLES } from "@/content/pages/print-samples";
import { cn } from "@/lib/cn";

import { flush } from "../../ems";
import { contentContainer, UpdatedLine } from "../page-frame";
import { Unbroken } from "../unbroken";

/** Which proofs count as free ones, one half of the window each. */
export function Count() {
  const {
    count: { id, title, kinds },
    updated,
  } = PRINT_SAMPLES;
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="page-screen grid scroll-mt-[var(--header-h)] grid-rows-2"
    >
      {kinds.map(({ counts, when, text }, index) => (
        <div
          key={counts}
          {...(index === 1 && { "data-head": "wine", ...onTone("wine") })}
          className="bg-bg-surface text-ink-primary flex"
        >
          <div
            className={cn(
              contentContainer,
              "relative grid w-full grid-cols-[calc(50*var(--u))_1fr] items-center gap-x-6 py-[calc(2*var(--u))]",
            )}
          >
            {index === 0 ? (
              <h2
                id={`${id}-title`}
                className="heading-page text-section absolute top-[calc(1.9*var(--u))] left-[var(--page-x)] max-lg:left-6"
              >
                {title}
              </h2>
            ) : (
              <UpdatedLine
                date={updated}
                className="absolute bottom-[calc(1.4*var(--u))] left-[var(--page-x)] max-lg:left-6"
              />
            )}
            <p className="heading-page text-figure whitespace-nowrap" style={flush(counts)}>
              {counts}
            </p>
            <div>
              <h3 className="heading-page text-section text-balance">
                <Unbroken text={when} />
              </h3>
              <p className="text-read mt-3 text-pretty">
                <Unbroken text={text} />
              </p>
            </div>
          </div>
        </div>
      ))}
    </section>
  );
}
