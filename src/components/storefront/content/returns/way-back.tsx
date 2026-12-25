import { RETURNS } from "@/content/pages/returns";
import { cn } from "@/lib/cn";

import { contentContainer } from "../page-frame";

/** The second term of the page and the only one said here: as wide as the page. */
export function WayBack() {
  const { id, lead, term, after } = RETURNS.back;
  return (
    <section
      id={id}
      data-band=""
      aria-labelledby={`${id}-title`}
      className="bg-bg-surface text-ink-primary scroll-mt-[var(--header-h)] overflow-clip"
    >
      <div
        className={cn(
          contentContainer,
          "page-screen flex flex-col justify-center pt-[calc(4*var(--u))] pb-[calc(3*var(--u))]",
        )}
      >
        <h2 id={`${id}-title`} className="heading-page">
          <span className="text-chapter block max-w-[calc(58*var(--u))] text-balance">{lead}</span>{" "}
          {/* 3.6 of its size long: it runs from one edge of the column to the other. */}
          <span className="-ml-[0.05em] block text-[length:calc(22.4*var(--u))] leading-[1.12] whitespace-nowrap">
            {term}
          </span>
        </h2>
        <p className="text-section mt-[calc(1.6*var(--u))]">{after}</p>
      </div>
    </section>
  );
}
