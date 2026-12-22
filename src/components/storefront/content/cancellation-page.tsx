import { cn } from "@/lib/cn";
import { CANCELLATION, CANCELLATION_OPENING } from "@/content/pages/cancellation";

import { openingTitle } from "./opening";
import { contentContainer, UpdatedLine } from "./page-frame";
import { ReadingBody } from "./reading-page";
import { RichText } from "./rich-text";
import { Unbroken } from "./unbroken";

/**
 * The cancellation page: a sheet still blank costs nothing to stop, and where the ink begins the answer changes. The
 * edge of the ink is the moment mass printing starts; past the second edge the goods are on the road.
 */
export function CancellationPage() {
  const { key, title, updated } = CANCELLATION;
  const [free, agreed, gone] = key?.items ?? [];
  if (!free || !agreed || !gone) return null;
  return (
    <div data-tone="coffee" className="bg-bg-surface text-ink-primary">
      <header
        id={key?.id}
        aria-label={key?.title}
        className="bg-stock-paper text-stock-ink scroll-mt-[var(--header-h)] overflow-clip [--accent:var(--stock-ink)]"
      >
        <div className="grid min-h-[clamp(36rem,calc(100svh-var(--header-h)),46rem)] grid-cols-[59%_23%_18%]">
          <div className="flex flex-col justify-between py-10 pr-10 pl-[max(var(--page-x),calc((100vw-var(--page-w))/2+var(--page-x)))]">
            <h1 className={openingTitle}>{title}</h1>
            <p className="heading-serif text-print-coffee -ml-3 text-[clamp(15.5rem,18.2vw,17.25rem)] leading-[1.15] whitespace-nowrap">
              {CANCELLATION_OPENING.fee}
            </p>
            <div className="max-w-[38rem]">
              <p className="text-2xl leading-8 font-semibold">{free.label}</p>
              <p className="text-lead mt-1">
                {free.value}. {CANCELLATION_OPENING.refund}
              </p>
            </div>
          </div>
          <Stage className="bg-print-coffee" {...agreed} foot={key?.foot} />
          <Stage className="bg-stock-ink pr-10" {...gone} />
        </div>
      </header>
      <ReadingBody content={CANCELLATION} />
      <UpdatedLine date={updated} className={cn(contentContainer, "pb-10")} />
    </div>
  );
}

/** A stretch of the order after the sheet has taken ink. */
function Stage({
  label,
  value,
  note,
  foot,
  className,
}: {
  label: string;
  value: string;
  note?: string;
  foot?: string | undefined;
  className: string;
}) {
  return (
    <div
      className={cn(
        "text-stock-paper flex flex-col justify-between px-8 py-10 [--accent:var(--stock-paper)]",
        className,
      )}
    >
      <p className="text-[0.9375rem] leading-6 text-pretty">{foot}</p>
      <div>
        <p className="text-lg leading-7 font-semibold text-pretty">{label}</p>
        <p className="heading-serif mt-2 text-[2.5rem] leading-[3rem]">
          <Unbroken text={value} />
        </p>
        {note ? (
          <p className="mt-4 text-[0.9375rem] leading-6 text-pretty">
            <RichText text={note} />
          </p>
        ) : null}
      </div>
    </div>
  );
}
