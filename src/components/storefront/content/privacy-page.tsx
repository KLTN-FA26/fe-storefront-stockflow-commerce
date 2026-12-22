import { cn } from "@/lib/cn";
import { PRIVACY } from "@/content/pages/privacy";

import { openingTitle } from "./opening";
import { contentContainer, ReadingStretch, UpdatedLine } from "./page-frame";
import { ReadingBody } from "./reading-page";

/** The privacy page: a letter drawn out of its envelope, and what it says is the page's answer. */
export function PrivacyPage() {
  const { title, summary, updated } = PRIVACY;
  return (
    <div data-tone="indigo" className="bg-bg-surface text-ink-primary">
      <header data-stop="" className="bg-print-indigo overflow-clip">
        <div className="relative mx-auto h-[max(36rem,calc(100dvh-var(--header-h)))] w-[72rem] max-w-full">
          {/* The envelope's back wall and its open flap, behind the letter. */}
          <svg
            aria-hidden="true"
            viewBox="0 0 1152 640"
            preserveAspectRatio="xMidYMax slice"
            className="absolute inset-0 size-full overflow-visible"
          >
            <path d="M0 330 L540 -34 Q576 -58 612 -34 L1152 330 Z" fill="var(--stock-kraft)" />
            <path d="M0 330 H1152 V760 H0 Z" fill="var(--print-coffee)" />
          </svg>
          <div className="m-drawn-out bg-stock-white text-stock-ink absolute inset-x-[7.5rem] top-12 bottom-0 px-16 pt-12 [filter:drop-shadow(var(--sh-leaf))]">
            <h1 className={openingTitle}>{title}</h1>
            <div className="big:mt-10 big:space-y-8 big:text-[1.75rem] big:leading-[2.75rem] mt-6 space-y-5 text-[1.375rem] leading-9">
              {summary.map((sentence) => (
                <p key={sentence} className="text-pretty">
                  {sentence}
                </p>
              ))}
            </div>
          </div>
          <svg
            aria-hidden="true"
            viewBox="0 0 1152 640"
            preserveAspectRatio="xMidYMax slice"
            className="absolute inset-0 size-full overflow-visible"
          >
            <path d="M0 330 L576 640 L0 760 Z" fill="var(--stock-kraft)" />
            <path d="M1152 330 L576 640 L1152 760 Z" fill="var(--stock-kraft)" />
            <path d="M-2 762 L540 542 Q576 526 612 542 L1154 762 Z" fill="var(--stock-kraft)" />
            <path
              d="M0 330 L505 602 M1152 330 L647 602 M-2 762 L540 542 Q576 526 612 542 L1154 762"
              fill="none"
              stroke="var(--print-coffee)"
              strokeOpacity="0.45"
              strokeWidth="1.5"
            />
          </svg>
        </div>
      </header>
      <ReadingStretch>
        <ReadingBody content={PRIVACY} />
        <UpdatedLine date={updated} className={cn(contentContainer, "pb-10")} />
      </ReadingStretch>
    </div>
  );
}
