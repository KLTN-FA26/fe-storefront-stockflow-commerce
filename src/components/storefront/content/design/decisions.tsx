import { DESIGN_GUIDE } from "@/content/pages/design-guide";
import { cn } from "@/lib/cn";

import { contentContainer, UpdatedLine } from "../page-frame";
import { RichText } from "../rich-text";
import { Unbroken } from "../unbroken";

/** Who decides on a design, on its colour and on what it shows: rows like those of the files (files.tsx). */
export function Decisions() {
  const { decisions, updated } = DESIGN_GUIDE;
  return (
    <div className={cn(contentContainer, "pt-[calc(4*var(--u))] pb-[calc(2.4*var(--u))]")}>
      {decisions.map(({ id, about, title, text }) => (
        <section
          key={id}
          id={id}
          aria-labelledby={`${id}-title`}
          className="border-ink-primary grid scroll-mt-[calc(var(--header-h)+1rem)] grid-cols-[calc(25*var(--u))_1fr] items-baseline border-t-2 pt-[calc(1.6*var(--u))] pb-[calc(2.4*var(--u))]"
        >
          <p className="text-sub font-semibold">{about}</p>
          <div className="max-w-[calc(50*var(--u))]">
            <h2 id={`${id}-title`} className="heading-page text-section text-pretty">
              <Unbroken text={title} />
            </h2>
            <p className="text-read mt-[calc(0.6*var(--u))] text-pretty">
              <RichText text={text} />
            </p>
          </div>
        </section>
      ))}
      <UpdatedLine date={updated} className="mt-[calc(1.6*var(--u))]" />
    </div>
  );
}
