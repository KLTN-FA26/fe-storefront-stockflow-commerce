import { TERMS } from "@/content/pages/terms";
import { cn } from "@/lib/cn";

import { contentContainer, UpdatedLine } from "../page-frame";
import { RichText } from "../rich-text";

/** What else a contract settles, to be read: plain words in two columns. */
export function Clauses() {
  return (
    <div
      className={cn(
        contentContainer,
        "page-screen flex flex-col justify-between gap-y-12 pt-[max(2.5rem,calc(3*var(--u)))] pb-10",
      )}
    >
      <div className="grid gap-x-[calc(6*var(--u))] gap-y-[max(2rem,calc(2.6*var(--u)))] lg:grid-cols-2">
        {TERMS.clauses.map(({ id, title, text }) => (
          <section
            key={id}
            id={id}
            className="scroll-mt-[calc(var(--header-h)+max(2.5rem,3*var(--u)))]"
          >
            <h2 className="heading-page text-section">{title}</h2>
            <div className="text-read mt-3 space-y-2 text-pretty">
              {text.map((paragraph) => (
                <p key={paragraph}>
                  <RichText text={paragraph} />
                </p>
              ))}
            </div>
          </section>
        ))}
      </div>
      <UpdatedLine date={TERMS.updated} />
    </div>
  );
}
