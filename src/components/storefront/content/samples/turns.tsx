import { onTone } from "@/constants/tones";
import { PRINT_SAMPLES } from "@/content/pages/print-samples";
import { cn } from "@/lib/cn";

import { contentContainer } from "../page-frame";
import { RichText } from "../rich-text";
import { Unbroken } from "../unbroken";

const { id, title, turns, answers, notes } = PRINT_SAMPLES.steps;
const COLOURS = { approve: "text-print-moss", reprint: "text-print-brick" } as const;

/** The customer's turn, with either answer in the colour it has on the proofs above. */
function Answers({ does }: { does: string }) {
  const words = new RegExp(`(${answers.approve}|${answers.reprint})`);
  return does.split(words).map((part) => {
    const answer = (["approve", "reprint"] as const).find((key) => answers[key] === part);
    return answer ? (
      <span key={part} className={cn("whitespace-nowrap", COLOURS[answer])}>
        {part}
      </span>
    ) : (
      part
    );
  });
}

/**
 * Whose turn it is, from the proof to the run: of the four one alone is the customer's. It is a strip of the proof's own
 * paper across the window, printed as their line on the sheet is.
 */
export function Turns() {
  return (
    <section
      id={id}
      data-head="wine"
      {...onTone("wine")}
      aria-labelledby={`${id}-title`}
      className="bg-bg-surface text-ink-primary scroll-mt-[var(--header-h)] overflow-clip"
    >
      <div
        className={cn(
          contentContainer,
          "page-screen flex flex-col justify-between gap-y-[calc(2.6*var(--u))] pt-[calc(3*var(--u))] pb-[calc(3.2*var(--u))]",
        )}
      >
        <h2 id={`${id}-title`} className="sr-only">
          {title}
        </h2>
        <ol className="grid grow grid-cols-2 content-between gap-x-6 gap-y-[calc(2.6*var(--u))]">
          {turns.map(({ who, does, own }, index) =>
            own ? (
              <li
                key={does}
                className="heading-page text-page-title text-stock-ink relative col-span-2 py-[calc(2.6*var(--u))] text-balance"
              >
                <span className="bg-stock-white absolute inset-y-0 left-1/2 w-screen -translate-x-1/2 bg-[url(/print/proof-shade.webp)] bg-size-[100%_100%] shadow-[var(--sh-leaf)]" />
                <span className="relative">
                  {who} <Answers does={does} />
                </span>
              </li>
            ) : (
              <li
                key={does}
                className={cn("heading-page text-section", index === 0 && "col-span-2")}
              >
                <span className="text-ink-secondary">{who}</span> <Unbroken text={does} />
              </li>
            ),
          )}
        </ol>
        <div className="text-read grid grid-cols-3 gap-x-[calc(3*var(--u))]">
          {notes.map((note, index) => (
            <p key={index} className="text-pretty">
              <RichText text={note} />
            </p>
          ))}
        </div>
      </div>
    </section>
  );
}
