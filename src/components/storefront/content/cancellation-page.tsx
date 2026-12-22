import { cn } from "@/lib/cn";
import { CANCELLATION, CANCELLATION_OPENING } from "@/content/pages/cancellation";

import { openingHeight, openingTitle } from "./opening";
import { contentContainer, ReadingStretch, UpdatedLine } from "./page-frame";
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
        data-stop=""
        className="bg-stock-paper text-stock-ink scroll-mt-[var(--header-h)] overflow-clip [--accent:var(--stock-ink)]"
      >
        <div className={cn(openingHeight, "grid grid-cols-[59%_23%_18%]")}>
          <div className="flex flex-col justify-between py-10 pr-10 pl-[max(var(--page-x),calc((100vw-var(--page-w))/2+var(--page-x)))]">
            <h1 className={openingTitle}>{title}</h1>
            <p className="heading-serif text-print-coffee -ml-3 text-[length:calc(16.5*var(--u))] leading-[1.15] whitespace-nowrap [--u:calc((var(--page-w)-2*var(--page-x))/80)]">
              {CANCELLATION_OPENING.fee}
            </p>
            <div className="max-w-[38rem]">
              <p className="text-2xl leading-8 font-semibold">{free.label}</p>
              <p className="text-lead mt-1">
                {free.value}. {CANCELLATION_OPENING.refund}
              </p>
            </div>
          </div>
          <Stage
            className="bg-print-coffee"
            pass={{ wait: 500, takes: 840 }}
            {...agreed}
            foot={key?.foot}
          />
          <Stage className="bg-stock-ink" pass={{ wait: 1340, takes: 660 }} {...gone} />
        </div>
      </header>
      <ReadingStretch>
        <ReadingBody content={CANCELLATION} />
        <UpdatedLine date={updated} className={cn(contentContainer, "pb-10")} />
      </ReadingStretch>
    </div>
  );
}

interface StageWords {
  label: string;
  value: string;
  note?: string | undefined;
  foot?: string | undefined;
}

function Words({ label, value, note, foot }: StageWords) {
  return (
    <>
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
    </>
  );
}

const STAGE = "flex flex-col justify-between py-10 pr-8 pl-8";

/**
 * A stretch of the order after the sheet has taken ink. The ink runs over it as the page opens, at one speed from the
 * first stretch into the next; the words are on the bare sheet in its own ink before that, so they can always be read.
 */
function Stage({
  className,
  pass,
  ...words
}: StageWords & { className: string; pass: { wait: number; takes: number } }) {
  return (
    <div className="relative grid">
      <div aria-hidden="true" inert className={cn(STAGE, "absolute inset-0")}>
        <Words {...words} />
      </div>
      <div
        className={cn(
          STAGE,
          "m-ink-across text-stock-paper relative [--accent:var(--stock-paper)]",
          className,
        )}
        style={{
          ["--m-wait" as string]: `${pass.wait}ms`,
          ["--m-pass" as string]: `${pass.takes}ms`,
        }}
      >
        <Words {...words} />
      </div>
    </div>
  );
}
