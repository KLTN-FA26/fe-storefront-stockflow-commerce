import { cn } from "@/lib/cn";
import { CANCELLATION } from "@/content/pages/cancellation";

import { contentContainer, UpdatedLine } from "../page-frame";
import css from "./after-cancel.module.css";

/** Written with a pen, in one go. */
const SIGNATURE =
  "M5 34C12 24 22 5 28 4C33 4 22 27 17 38C24 24 34 9 40 9C45 10 34 29 34 34C35 38 45 25 50 20C46 27 45 33 49 33C55 33 60 21 65 20C69 20 61 31 66 32C73 33 79 14 88 6C93 3 91 12 84 22C78 31 78 35 83 34C91 33 97 23 103 22C107 22 101 31 106 31C114 31 121 25 129 17M14 42C46 37 84 35 118 38";

/** What becomes of the contract, on its own paper: two halves, and in the second the customer has signed. */
export function AfterCancel() {
  const { after, updated } = CANCELLATION;
  const { id, title, ways, line } = after;
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      data-sheet=""
      data-head="white"
      className="bg-bg-surface text-ink-primary scroll-mt-[var(--header-h)]"
    >
      <h2 id={`${id}-title`} className="sr-only">
        {title}
      </h2>
      <div className={cn(contentContainer, "grid grid-cols-2")}>
        {ways.map((way, index) => (
          <div
            key={way.title}
            className={cn(
              "flex flex-col pt-[calc(5*var(--u))] pb-[calc(2.6*var(--u))]",
              index > 0 && "border-ink-primary border-l-2 pl-[calc(3*var(--u))]",
            )}
          >
            <h3 className="heading-page text-chapter">{way.title}</h3>
            <p className="text-lead mt-[calc(0.8*var(--u))]">{way.text}</p>
            <div className="mt-[calc(4*var(--u))] w-[calc(32*var(--u))]">
              <div className="border-ink-primary flex h-[calc(6.4*var(--u))] items-end border-b-2">
                {index > 0 ? (
                  <svg
                    aria-hidden="true"
                    viewBox="0 0 134 45"
                    className={cn(css.signature, "ml-[calc(2*var(--u))] w-[calc(17*var(--u))]")}
                  >
                    <path
                      pathLength="1"
                      fill="none"
                      stroke="var(--tried-ink)"
                      strokeWidth="1.5"
                      strokeLinecap="round"
                      strokeLinejoin="round"
                      d={SIGNATURE}
                    />
                  </svg>
                ) : null}
              </div>
              <p className="text-support mt-2">{line}</p>
            </div>
            {index === 0 ? (
              <UpdatedLine
                date={updated}
                className="text-ink-secondary mt-auto pt-[calc(4*var(--u))]"
              />
            ) : null}
          </div>
        ))}
      </div>
    </section>
  );
}
