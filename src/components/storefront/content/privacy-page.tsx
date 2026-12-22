import { PRIVACY } from "@/content/pages/privacy";

import { openingTitle } from "./opening";
import { ReadingStretch, ClosingLinks } from "./page-frame";
import { OutsideServices, VerificationFigure } from "./privacy-figures";
import { ReadingBody } from "./reading-page";

/** The privacy page: a letter drawn out of its envelope, and what it says is the page's answer. */
export function PrivacyPage() {
  const { title, summary, updated } = PRIVACY;
  return (
    <div data-ground="indigo" className="bg-bg-surface text-ink-primary">
      <header data-stop="" className="bg-print-indigo overflow-clip">
        <div className="relative mx-auto h-[max(36rem,calc(100dvh-var(--header-h)))] w-[calc(72*var(--u))] max-w-full [--u:calc((var(--page-w)-2*var(--page-x))/80)]">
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
          <div className="m-drawn-out bg-stock-white text-stock-ink absolute inset-x-[calc(7.5*var(--u))] top-[calc(3*var(--u))] bottom-0 px-[calc(4*var(--u))] pt-[calc(3*var(--u))] [filter:drop-shadow(var(--sh-leaf))]">
            <h1 className={openingTitle}>{title}</h1>
            <div className="text-lead mt-[calc(1.5*var(--u))] space-y-[calc(1.25*var(--u))]">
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
        <ReadingBody
          content={PRIVACY}
          figures={{ services: <OutsideServices />, verification: <VerificationFigure /> }}
        />
      </ReadingStretch>
      <ClosingLinks links={PRIVACY.related} updated={updated} />
    </div>
  );
}
