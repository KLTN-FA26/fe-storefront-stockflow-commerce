import { onTone } from "@/constants/tones";
import { cn } from "@/lib/cn";
import { PAYMENT } from "@/content/pages/payment";

import { contentContainer } from "../page-frame";
import { withUnits } from "../unbroken";

const signed = (at: number) => (at < 0 ? `\u2212${-at}` : at > 0 ? `+${at}` : "0");

/** The days we remind on, counted from the due day: that day is the nought, and the largest thing here. */
export function Reminders() {
  const { id, title, how, marks } = PAYMENT.reminders;
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      data-head="coffee"
      {...onTone("coffee")}
      className="bg-bg-surface text-ink-primary scroll-mt-[var(--header-h)] overflow-clip"
    >
      <div
        className={cn(
          contentContainer,
          "page-screen flex flex-col justify-between py-[calc(3.4*var(--u))]",
        )}
      >
        <div className="flex items-baseline justify-between">
          <h2 id={`${id}-title`} className="heading-page text-chapter">
            {title}
          </h2>
          <p className="text-lead">{how}</p>
        </div>
        <ol className="grid grid-cols-[calc(21*var(--u))_calc(22*var(--u))_calc(21*var(--u))_auto] grid-rows-[auto_minmax(calc(4.6*var(--u)),auto)]">
          {marks.map(({ at, label, note }) => (
            <li key={at} className="row-span-2 grid grid-rows-subgrid content-end">
              <p
                className={cn(
                  "heading-page -ml-[0.045em] self-end whitespace-nowrap",
                  at === 0
                    ? "text-[length:calc(33*var(--u))] leading-[calc(27.6*var(--u))]"
                    : "text-[length:calc(11*var(--u))] leading-[calc(10.6*var(--u))]",
                )}
              >
                {signed(at)}
                {at === 0 ? null : <span className="text-sub ml-1 tracking-normal"> ngày</span>}
              </p>
              <div>
                <p
                  className={cn(
                    "font-semibold whitespace-pre",
                    at === 0 ? "heading-page text-section" : "text-sub",
                  )}
                >
                  {label}
                </p>
                {/* What lateness brings holds for both days after the due one, and runs under both. */}
                {note ? (
                  <p
                    className={cn(
                      "text-support mt-1 whitespace-pre-line",
                      at < 0 ? "w-[calc(14*var(--u))] text-balance" : "w-[calc(36.6*var(--u))]",
                    )}
                  >
                    {withUnits(note)}
                  </p>
                ) : null}
              </div>
            </li>
          ))}
        </ol>
      </div>
    </section>
  );
}
