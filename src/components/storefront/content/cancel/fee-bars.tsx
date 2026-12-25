import { onTone } from "@/constants/tones";
import { cn } from "@/lib/cn";
import { CANCELLATION } from "@/content/pages/cancellation";

import { contentContainer } from "../page-frame";
import { RichText } from "../rich-text";
import { Unbroken } from "../unbroken";

import type { Rich } from "@/content/types";

/** Part of a sum: paper is money that is there, an outline what of it is gone or still missing. */
function Piece({ paper, words, how }: { paper?: boolean; words: string; how?: Rich }) {
  return (
    <p
      className={cn(
        "border-ink-primary flex h-[calc(8.6*var(--u))] items-center justify-between border-[calc(0.26*var(--u))] px-[calc(1.6*var(--u))] whitespace-nowrap",
        paper && "bg-ink-primary text-ink-inverse [--accent:var(--tone)]",
      )}
    >
      <span className="heading-page text-chapter">{words}</span>{" "}
      {how ? (
        <span className="text-read">
          <RichText text={how} />
        </span>
      ) : null}
    </p>
  );
}

/**
 * The fee comes out of what was paid. Two strips of the same length, parted at the same place: the first is what was
 * paid, and what is left of it goes back; the second is the fee, and what is missing of it is owed.
 */
export function FeeBars() {
  const { id, title, text, paid, fee, more, less } = CANCELLATION.fee;
  const strip = "mt-[calc(0.9*var(--u))] grid grid-cols-[calc(30*var(--u))_1fr]";
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      data-head="tried"
      {...onTone("tried")}
      className="bg-bg-surface text-ink-primary scroll-mt-[var(--header-h)] overflow-clip"
    >
      <div
        className={cn(
          contentContainer,
          "page-screen flex flex-col justify-between gap-y-[calc(2.4*var(--u))] py-[calc(3.4*var(--u))]",
        )}
      >
        <div className="flex items-start justify-between">
          <h2
            id={`${id}-title`}
            className="heading-page text-chapter w-[calc(38*var(--u))] text-balance"
          >
            <Unbroken text={title} />
          </h2>
          <div className="text-read w-[calc(36*var(--u))]">
            {text.map((paragraph) => (
              <p key={paragraph} className="text-pretty">
                {paragraph}
              </p>
            ))}
          </div>
        </div>
        <div>
          <h3 className="text-lead">{more.title}</h3>
          <div className={strip}>
            <Piece words={fee} />
            <Piece paper words={more.rest} how={more.how} />
          </div>
        </div>
        <div>
          <h3 className="text-lead">{less.title}</h3>
          <div className={strip}>
            <Piece paper words={paid} />
            <Piece words={less.rest} how={less.how} />
          </div>
        </div>
      </div>
    </section>
  );
}
