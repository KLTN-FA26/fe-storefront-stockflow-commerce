import { DELIVERY } from "@/content/pages/delivery";
import { cn } from "@/lib/cn";

import { contentContainer } from "../page-frame";
import { Unbroken } from "../unbroken";

/** Its three stretches, for the road itself and for what is said under it. */
const road = "grid grid-cols-[calc(19*var(--u))_calc(41*var(--u))_calc(20*var(--u))]";

/** The road an order goes, from the contract to the last lot; the address changes on its open stretch alone. */
export function AddressChange() {
  const { id, title, stretches, text } = DELIVERY.address;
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
          "page-screen flex flex-col justify-between gap-y-[calc(3*var(--u))] pt-[calc(4*var(--u))] pb-[calc(4.4*var(--u))]",
        )}
      >
        <h2 id={`${id}-title`} className="heading-page text-chapter">
          {title}
        </h2>
        <ol className={cn(road, "h-[calc(6*var(--u))]")}>
          {stretches.map(({ when, answer, open }, index) =>
            open ? (
              <li key={when} className="relative">
                <p className="text-section absolute bottom-full left-[calc(3.9*var(--u))] mb-[calc(2.6*var(--u))]">
                  {when}
                </p>
                {/* Its capitals are as tall as the line, and stand on its lower edge. */}
                <p className="heading-page absolute bottom-0 left-[calc(3.6*var(--u))] mb-[-0.125em] text-[length:calc(8.6*var(--u))] leading-none whitespace-nowrap">
                  {answer}
                </p>
              </li>
            ) : (
              <li
                key={when}
                className={cn(
                  "text-stock-paper relative flex flex-col justify-center whitespace-nowrap",
                  index > 0 && "pl-[calc(2*var(--u))]",
                )}
              >
                <span
                  aria-hidden="true"
                  className={cn(
                    "bg-stock-ink absolute inset-y-0 w-screen",
                    index > 0 ? "left-0" : "right-0",
                  )}
                />
                <span className="text-support relative">{when}</span>
                <span className="heading-page text-section relative">{answer}</span>
              </li>
            ),
          )}
        </ol>
        <div className={road}>
          {stretches.map(({ when, how, open }) =>
            open ? (
              <div key={when} className="ml-[calc(3.9*var(--u))] max-w-[calc(34*var(--u))]">
                {text.map((paragraph, at) => (
                  <p
                    key={paragraph}
                    className={cn(
                      "text-pretty",
                      at ? "text-read mt-[calc(1*var(--u))]" : "text-lead",
                    )}
                  >
                    <Unbroken text={paragraph} />
                  </p>
                ))}
              </div>
            ) : (
              <p key={when} className="text-read max-w-[calc(16*var(--u))] text-pretty">
                {how}
              </p>
            ),
          )}
        </div>
      </div>
    </section>
  );
}
