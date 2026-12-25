import { DELIVERY } from "@/content/pages/delivery";
import { cn } from "@/lib/cn";

import { contentContainer } from "../page-frame";
import { RichText } from "../rich-text";
import { Unbroken } from "../unbroken";

/** What must be paid before a lot leaves, each with a tick of its own; then what the contract says of the trip itself. */
export function Release() {
  const { id, title, lead, payments, waiver, notes } = DELIVERY.release;
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn(
        contentContainer,
        "page-screen flex scroll-mt-[var(--header-h)] flex-col justify-between gap-y-[calc(2.4*var(--u))] pt-[calc(4*var(--u))] pb-[calc(3.6*var(--u))]",
      )}
    >
      <div>
        <h2 id={`${id}-title`} className="heading-page text-chapter">
          <Unbroken text={title} />
        </h2>
        <p className="text-lead mt-[calc(0.6*var(--u))]">{lead}</p>
        <ul className="border-ink-primary mt-[calc(2.4*var(--u))] border-t-2">
          {payments.map(({ name, scope }, index) => (
            <li
              key={index}
              className="border-border-strong text-chapter flex items-center gap-x-[calc(2.4*var(--u))] border-b py-[calc(0.9*var(--u))] whitespace-nowrap"
            >
              <svg
                viewBox="0 0 34 26"
                aria-hidden="true"
                className="text-accent w-[calc(3.6*var(--u))]"
              >
                <path
                  d="M3 13.5L12.5 22.5L31 3.5"
                  fill="none"
                  stroke="currentColor"
                  strokeWidth="5.6"
                />
              </svg>
              <span>
                <span className="heading-page">{scope ? `${name},` : name}</span>
                {scope ? ` ${scope}` : null}
              </span>
            </li>
          ))}
        </ul>
        <p className="text-read mt-[calc(1.2*var(--u))] ml-[calc(6*var(--u))] max-w-[calc(52*var(--u))] text-pretty">
          <Unbroken text={waiver} />
        </p>
      </div>
      <div className="grid grid-cols-3 gap-x-[calc(4*var(--u))]">
        {notes.map((note) => (
          <section key={note.id} id={note.id} className="scroll-mt-[calc(var(--header-h)+2rem)]">
            <h3 className="heading-page text-sub">{note.title}</h3>
            <p className="text-read mt-1 text-pretty">
              <RichText text={note.text} />
            </p>
          </section>
        ))}
      </div>
    </section>
  );
}
