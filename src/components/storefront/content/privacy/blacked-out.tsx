import { onTone } from "@/constants/tones";
import { PRIVACY } from "@/content/pages/privacy";
import { cn } from "@/lib/cn";

import { contentContainer, UpdatedLine } from "../page-frame";

import css from "./blacked-out.module.css";
import { Opened } from "./opened";

const { updated, verification } = PRIVACY;

/**
 * What the public page behind a contract's QR code leaves out, as such a thing looks on paper: the words as large as
 * the column, and a black bar drawn over each while one scrolls to them.
 */
export function BlackedOut() {
  const { id, title, says, hidden, text } = verification;
  return (
    <section
      id={id}
      aria-labelledby={`${id}-ten`}
      data-head="paper"
      {...onTone("paper")}
      className="bg-bg-surface text-ink-primary scroll-mt-[var(--header-h)] overflow-clip"
    >
      <div
        className={cn(
          contentContainer,
          css.page,
          "page-screen flex flex-col justify-between gap-y-4 pt-[max(1.75rem,calc(2.4*var(--u)))] pb-[max(1.5rem,calc(1.6*var(--u)))]",
        )}
      >
        <Opened id={id} title={title} says={says} />
        {/* The title has said them; this is how it looks. */}
        <p aria-hidden="true" className={cn("heading-page", css.words)}>
          {hidden.map((words) => (
            <span key={words}>{words}</span>
          ))}
        </p>
        <div>
          <div className="text-lead grid gap-x-[calc(4*var(--u))] gap-y-3 text-pretty lg:grid-cols-2">
            {text.map((sentence) => (
              <p key={sentence}>{sentence}</p>
            ))}
          </div>
          <UpdatedLine date={updated} className="mt-5" />
        </div>
      </div>
    </section>
  );
}
