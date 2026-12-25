import { onTone } from "@/constants/tones";
import { cn } from "@/lib/cn";
import { PAYMENT } from "@/content/pages/payment";

import { contentContainer, UpdatedLine } from "../page-frame";
import { RichText } from "../rich-text";

/** What is left to be read, on the paper of the slip again: four rules, two abreast. */
export function PaymentRules() {
  const { rules, updated } = PAYMENT;
  return (
    <div data-head="kraft" {...onTone("kraft")} className="bg-bg-surface text-ink-primary">
      <div
        className={cn(
          contentContainer,
          "page-screen flex flex-col justify-between gap-y-[calc(3*var(--u))] py-[calc(3.4*var(--u))]",
        )}
      >
        <div className="grid grow grid-cols-2 content-evenly gap-x-[calc(6*var(--u))] gap-y-[calc(3.5*var(--u))]">
          {rules.map(({ id, title, text }) => (
            <section
              key={id}
              id={id}
              aria-labelledby={`${id}-title`}
              className="scroll-mt-[calc(var(--header-h)+2rem)]"
            >
              <h2 id={`${id}-title`} className="heading-page text-section">
                {title}
              </h2>
              <p className="text-lead mt-3 text-pretty">
                <RichText text={text} />
              </p>
            </section>
          ))}
        </div>
        <UpdatedLine date={updated} />
      </div>
    </div>
  );
}
