import { cn } from "@/lib/cn";
import { PAYMENT } from "@/content/pages/payment";

import { contentContainer } from "../page-frame";
import { RichText } from "../rich-text";
import { Unbroken } from "../unbroken";
import css from "./slip.module.css";

const SECOND = "pl-[calc(2*var(--u))]";

/**
 * The transfer's own form, so near that it fills the window and its lines run out of it: the content is the one line a
 * customer fills in, and it is filled in, in their ink.
 */
export function TransferForm() {
  const { id, title, where, sample, parts, results, foot } = PAYMENT.transfer;
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      data-sheet=""
      data-head="white"
      className="bg-bg-surface text-ink-primary page-screen relative grid scroll-mt-[var(--header-h)] grid-rows-[auto_1fr_auto] overflow-clip"
    >
      {/* Until the slip has gone the header keeps its colour. */}
      <span aria-hidden="true" data-head="kraft" className={css.edge} />
      <div
        className={cn(
          contentContainer,
          "flex items-end justify-between gap-x-[calc(4*var(--u))] pt-[calc(4*var(--u))] pb-[calc(1.5*var(--u))]",
        )}
      >
        <h2 id={`${id}-title`} className="heading-page text-chapter whitespace-nowrap">
          {title}
        </h2>
        <p className="text-lead max-w-[calc(38*var(--u))] text-pretty">
          <RichText text={where} />
        </p>
      </div>
      <div className="border-ink-primary border-y-2">
        <dl className={cn(contentContainer, "grid h-full grid-cols-[calc(62.5*var(--u))_1fr]")}>
          {parts.map(({ name, written }, index) => (
            <div
              key={name}
              className={cn(
                "grid grid-rows-[auto_1fr] pt-[calc(1.1*var(--u))] pb-[calc(2.4*var(--u))]",
                index === 1 && cn(SECOND, "border-ink-primary border-l-2"),
              )}
            >
              <dt className="text-lead flex justify-between">
                {name}
                {index === 1 ? <span className="text-support">{sample}</span> : null}
              </dt>
              <dd className="heading-page flex items-center text-[length:calc(5.2*var(--u))] leading-none whitespace-nowrap text-(--tried-ink)">
                {written}
              </dd>
            </div>
          ))}
        </dl>
      </div>
      <div className={cn(contentContainer, "pt-[calc(1.8*var(--u))] pb-[calc(2.2*var(--u))]")}>
        <dl className="grid grid-cols-2 gap-x-[calc(4*var(--u))]">
          {results.map(({ when, then }) => (
            <div key={when}>
              <dt className="text-lead">{when}</dt>
              <dd className="heading-page text-section mt-1 text-pretty">
                <Unbroken text={then} />
              </dd>
            </div>
          ))}
        </dl>
        <p className="text-support mt-[calc(1.6*var(--u))]">{foot}</p>
      </div>
    </section>
  );
}
