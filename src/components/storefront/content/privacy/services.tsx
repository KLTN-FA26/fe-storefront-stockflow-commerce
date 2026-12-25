import { onTone } from "@/constants/tones";
import { PRIVACY } from "@/content/pages/privacy";
import { cn } from "@/lib/cn";

import { contentContainer } from "../page-frame";

import { Opened } from "./opened";

const { id, title, says, items } = PRIVACY.services;

/** Who else gets a part of the data: a line each, the service large and what goes to it beside it. */
export function Services() {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-ten`}
      data-head="night"
      {...onTone("night")}
      className="bg-bg-surface text-ink-primary scroll-mt-[var(--header-h)] overflow-clip"
    >
      <div
        className={cn(
          contentContainer,
          "page-screen flex flex-col gap-y-[max(1.75rem,calc(2.4*var(--u)))] pt-[max(2.25rem,calc(2.4*var(--u)))] pb-[max(1.5rem,calc(1.6*var(--u)))]",
        )}
      >
        <Opened id={id} title={title} says={says} />
        <dl className="grid flex-1 auto-rows-fr gap-y-6 lg:gap-y-0">
          {items.map(({ name, gets }) => (
            <div
              key={name}
              className="grid content-start items-baseline gap-x-[calc(3*var(--u))] gap-y-1 lg:grid-cols-[calc(29*var(--u))_1fr]"
            >
              <dt className="heading-page text-print-pale text-chapter">{name}</dt>
              <dd className="text-lead text-pretty">{gets}</dd>
            </div>
          ))}
        </dl>
      </div>
    </section>
  );
}
