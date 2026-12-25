import { PRIVACY } from "@/content/pages/privacy";
import { cn } from "@/lib/cn";

import { contentContainer } from "../page-frame";
import { Unbroken } from "../unbroken";

import { Opened } from "./opened";

const { account, notes } = PRIVACY;

/** What an account holds, each thing with what it is there for: under the title, and read down two columns. */
export function AccountData() {
  const { id, title, says, items } = account;
  return (
    <section
      id={id}
      aria-labelledby={`${id}-ten`}
      className={cn(
        contentContainer,
        "page-screen flex scroll-mt-[var(--header-h)] flex-col justify-between gap-y-[max(2rem,calc(2.4*var(--u)))] py-[max(2.25rem,calc(2.6*var(--u)))]",
      )}
    >
      <Opened id={id} title={title} says={says} />
      <dl className="grid grow gap-x-[calc(6*var(--u))] gap-y-[max(1.5rem,calc(1.2*var(--u)))] lg:grid-flow-col lg:grid-cols-2 lg:grid-rows-[repeat(4,auto)] lg:content-between lg:items-baseline">
        {items.map(({ what, use }) => (
          <div key={what}>
            <dt className="heading-page text-section">
              <Unbroken text={what} />
            </dt>
            <dd className="text-lead mt-1 text-pretty">{use}</dd>
          </div>
        ))}
      </dl>
    </section>
  );
}

/** What is kept besides, each at the moment it comes about. */
export function Moments() {
  return (
    <div
      className={cn(
        contentContainer,
        "grid gap-x-[calc(4*var(--u))] gap-y-10 pt-[max(1rem,calc(1*var(--u)))] pb-[max(3rem,calc(4*var(--u)))] lg:grid-cols-3",
      )}
    >
      {notes.map(({ id, title, text }) => (
        <section
          key={id}
          id={id}
          className="scroll-mt-[calc(var(--header-h)+max(2.5rem,3*var(--u)))]"
        >
          <h2 className="heading-page text-section">{title}</h2>
          <div className="text-read mt-3 space-y-2 text-pretty">
            {text.map((paragraph) => (
              <p key={paragraph}>{paragraph}</p>
            ))}
          </div>
        </section>
      ))}
    </div>
  );
}
