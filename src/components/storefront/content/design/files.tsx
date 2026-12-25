import { DESIGN_GUIDE } from "@/content/pages/design-guide";
import { cn } from "@/lib/cn";

import { contentContainer } from "../page-frame";
import { Unbroken, withUnits } from "../unbroken";

/** The formats the design tool takes, as large as the longer row lets them be. */
export function Files() {
  const { id, title, groups } = DESIGN_GUIDE.files;
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn(
        contentContainer,
        "scroll-mt-[var(--header-h)] pt-[calc(3*var(--u))] pb-[calc(6*var(--u))]",
      )}
    >
      <h2 id={`${id}-title`} className="heading-page text-section">
        {title}
      </h2>
      <dl className="mt-[calc(1.5*var(--u))]">
        {groups.map(({ name, formats, text }) => (
          <div
            key={name}
            className="border-ink-primary grid grid-cols-[calc(25*var(--u))_1fr] items-baseline border-t-2 py-[calc(1.6*var(--u))]"
          >
            <dt className="text-sub font-semibold">{name}</dt>
            <dd className="heading-page text-page-title leading-none whitespace-nowrap">
              {formats}
            </dd>
            <dd className="text-read col-start-2 mt-[calc(1*var(--u))]">
              <Unbroken text={withUnits(text)} />
            </dd>
          </div>
        ))}
      </dl>
    </section>
  );
}
