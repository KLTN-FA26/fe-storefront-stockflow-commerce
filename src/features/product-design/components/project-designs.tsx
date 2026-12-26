"use client";

import { isReturned, isUnderReview } from "../lifecycle";
import { reservedQuoteDesignIds } from "../quote-request-rules";
import { COLOR_DISCLAIMER } from "./color-disclaimer";
import { designQuoteOf, type QuoteStates } from "./design-quote";
import { DesignTile } from "./design-tile";

import type { Design, ProjectQuoteRequest } from "../types";

const TITLE = "Các bản thiết kế";

/** The most that stand in one row, and so in the first window. */
const FIRST_ROW = 3;

/** What waits for the customer before what waits for us; within each, the one touched last first, as they come. */
const rankOf = (design: Design) =>
  isReturned(design) ? 0 : design.status === "DRAFT" ? 1 : isUnderReview(design.status) ? 3 : 2;

/**
 * How wide each design is, in sixths of its row: three in a row, and two, wider, in the last rows where three would end
 * beside a hole.
 */
function spanOf(index: number, count: number): string {
  const halves = count % 3 === 0 ? 0 : count % 3 === 2 ? 2 : 4;
  const lastOfOdd = count % 2 === 1 && index === count - 1;
  return `${lastOfOdd ? "md:max-xl:col-span-2 " : ""}${
    index >= count - halves ? "xl:col-span-3" : "xl:col-span-2"
  }`;
}

/** The project's designs, large, each with where it stands and what to do about it. */
export function ProjectDesigns({
  designs,
  projectId,
  open,
  requests,
  quoteStates,
  onAsk,
  onDelete,
}: {
  designs: readonly Design[];
  projectId: string;
  open: boolean;
  /** The project's quote requests, the newest first; undefined while they are read, null where they cannot be. */
  requests: readonly ProjectQuoteRequest[] | null | undefined;
  quoteStates: QuoteStates | "reading" | undefined;
  /** Asks a quote for one design; null for an account that may not. */
  onAsk: ((design: Design) => void) | null;
  onDelete: (design: Design) => void;
}) {
  const shown = designs.toSorted((a, b) => rankOf(a) - rankOf(b));
  const alone = shown.length === 1;
  const reserved = reservedQuoteDesignIds(requests ?? undefined);
  return (
    <section aria-labelledby="project-designs">
      <h2 id="project-designs" className="sr-only">
        {TITLE}
      </h2>
      {shown.length === 0 ? (
        <p className="text-read text-ink-secondary">Dự án đã đóng và không có bản thiết kế nào.</p>
      ) : (
        <>
          <ul
            aria-label="Các bản trong dự án"
            className={
              alone ? undefined : "grid gap-x-8 gap-y-11 md:grid-cols-2 xl:grid-cols-6 xl:gap-x-10"
            }
          >
            {shown.map((design, index) => {
              const quote = requests ? designQuoteOf(design.id, requests) : requests;
              return (
                <li key={design.id} className={alone ? undefined : spanOf(index, shown.length)}>
                  <DesignTile
                    design={design}
                    projectId={projectId}
                    open={open}
                    alone={alone}
                    eager={index < FIRST_ROW}
                    quote={quote}
                    // The ask takes a design again while its price is worked out, or where we began its quote ourselves.
                    asksMore={
                      design.status === "APPROVED" &&
                      !!quote &&
                      quote.kind !== "free" &&
                      !reserved.has(design.id)
                    }
                    states={quoteStates}
                    onAsk={onAsk ? () => onAsk(design) : null}
                    onDelete={onDelete}
                  />
                </li>
              );
            })}
          </ul>
          <p className="text-note text-ink-secondary mt-10">{COLOR_DISCLAIMER}.</p>
        </>
      )}
    </section>
  );
}

/** Where the designs will stand, while they are read. */
export function ProjectDesignsSkeleton() {
  return (
    <div
      role="status"
      aria-label="Đang tải danh sách thiết kế"
      className="grid animate-pulse gap-x-8 gap-y-11 motion-reduce:animate-none md:grid-cols-2 xl:gap-x-10"
    >
      {[0, 1].map((index) => (
        <div key={index} aria-hidden="true">
          <div className="bg-bg-muted h-56 rounded-[var(--r-md)] lg:h-[clamp(11rem,calc(100svh-30rem),20rem)]" />
          <div className="bg-bg-muted mt-4 h-7 w-3/5 rounded-[var(--r-sm)]" />
          <div className="bg-bg-muted mt-3 h-5 w-2/5 rounded-[var(--r-sm)]" />
        </div>
      ))}
    </div>
  );
}
