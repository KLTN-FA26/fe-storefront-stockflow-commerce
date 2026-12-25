import { RETURNS } from "@/content/pages/returns";
import { cn } from "@/lib/cn";

import { contentContainer } from "../page-frame";
import { RichText } from "../rich-text";

/** The five steps as a play is written: who, and what they do. The customer's part is in the colour of the page. */
export function Steps() {
  const { id, title, items } = RETURNS.steps;
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn(
        contentContainer,
        "page-screen flex scroll-mt-[var(--header-h)] flex-col justify-between gap-y-[calc(2.2*var(--u))] pt-[calc(3.6*var(--u))] pb-[calc(3.6*var(--u))]",
      )}
    >
      <h2 id={`${id}-title`} className="text-section">
        {title}
      </h2>
      <ol className="grid auto-rows-fr gap-y-[calc(1.5*var(--u))]">
        {items.map(({ by, who, does, note }, index) => (
          <li
            key={index}
            className="grid grid-cols-[calc(32*var(--u))_1fr] content-start items-baseline"
          >
            <p
              className={cn(
                "text-chapter col-span-2 grid grid-cols-subgrid",
                by === "customer" && "text-accent",
              )}
            >
              <span>{who} </span>
              <span className="heading-page">{does}</span>
            </p>
            {note ? (
              <p className="text-read col-start-2 mt-1 text-pretty">
                <RichText text={note} />
              </p>
            ) : null}
          </li>
        ))}
      </ol>
    </section>
  );
}
