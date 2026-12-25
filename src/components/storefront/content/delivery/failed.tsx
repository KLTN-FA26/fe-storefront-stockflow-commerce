import { DELIVERY } from "@/content/pages/delivery";
import { cn } from "@/lib/cn";

import { flush } from "../../ems";
import { contentContainer, UpdatedLine } from "../page-frame";
import { RichText } from "../rich-text";
import { Unbroken } from "../unbroken";

/** A truck that came back with the goods: until when the customer chooses, large, and the three ways on from there. */
export function FailedDelivery() {
  const { failed, updated } = DELIVERY;
  const { id, title, ours, term, lead, ways, short } = failed;
  return (
    <div className={cn(contentContainer, "page-screen flex flex-col justify-between pb-12")}>
      <section
        id={id}
        aria-labelledby={`${id}-title`}
        className="scroll-mt-[var(--header-h)] pt-[calc(3.2*var(--u))]"
      >
        <div className="grid grid-cols-[calc(38*var(--u))_1fr] items-baseline gap-x-[calc(3*var(--u))]">
          <h2 id={`${id}-title`} className="heading-page text-chapter">
            {title}
          </h2>
          <p className="text-lead text-pretty">
            <Unbroken text={ours} />
          </p>
        </div>
        <div className="mt-[calc(2.4*var(--u))] grid grid-cols-[calc(38*var(--u))_1fr] items-end gap-x-[calc(3*var(--u))]">
          <p className="heading-page text-figure text-accent whitespace-nowrap" style={flush(term)}>
            {term}
          </p>
          <p className="text-section text-pretty">
            <Unbroken text={lead} />
          </p>
        </div>
        <ul className="border-ink-primary mt-[calc(2*var(--u))] grid grid-cols-3 gap-x-[calc(3*var(--u))] border-t-2 pt-[calc(1.4*var(--u))]">
          {ways.map((way) => (
            <li key={way.title}>
              <h3 className="heading-page text-section">{way.title}</h3>
              <p className="text-read mt-1 text-pretty">
                <RichText text={way.text} />
              </p>
            </li>
          ))}
        </ul>
      </section>
      <div>
        <section
          id={short.id}
          className="border-ink-primary mt-[calc(3*var(--u))] grid scroll-mt-[calc(var(--header-h)+2rem)] grid-cols-[calc(38*var(--u))_1fr] items-baseline gap-x-[calc(3*var(--u))] border-t-2 pt-[calc(1.2*var(--u))]"
        >
          <h2 className="heading-page text-section">{short.title}</h2>
          <p className="text-lead">
            <RichText text={short.text} />
          </p>
        </section>
        <UpdatedLine date={updated} className="mt-[calc(2.4*var(--u))]" />
      </div>
    </div>
  );
}
