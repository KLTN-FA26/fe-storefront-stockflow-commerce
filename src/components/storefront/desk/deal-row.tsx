import Link from "next/link";

import { stepOf, type OrderPlace } from "@/lib/domain/order-way";
import { cn } from "@/lib/cn";

import { GoodsPicture } from "./goods-picture";
import { PathLine } from "./path-line";

import type { ReactNode, Ref } from "react";

interface DealRowProps {
  href: string;
  /** What the way in leads to, for those who cannot see the row it covers: said after the goods. */
  label: string;
  picture: {
    said: readonly (string | null | undefined)[];
    src?: string | null | undefined;
    pending?: boolean;
  };
  /** The goods, in the words the customer knows them by. */
  title: ReactNode;
  /** Its number, its day: what one looks an order up by. */
  meta: ReactNode;
  /** Where it stands on its way; none for a deal that goes no way, or that has only begun one. */
  place?: OrderPlace | null | undefined;
  state: string;
  /** What the state asks for or leaves open: the next payment, the day a quote ends. */
  note?: ReactNode;
  /** Left out by a list that has none in any row: it has no column for it then. */
  amount?: ReactNode;
  /** Under the amount: how much of it is paid. */
  settled?: ReactNode;
  /** A way of its own beside the row's: above the row's link. */
  extra?: ReactNode;
  waiting?: boolean;
  ref?: Ref<HTMLElement>;
}

/** Picture, goods, state, money: the columns every list of deals shares, so lists read alike wherever they stand. */
const rowGrid =
  "border-border-default grid grid-cols-[6.5rem_minmax(0,1fr)] gap-x-5 gap-y-3 border-b md:gap-x-8";
const priced = "md:grid-cols-[11rem_minmax(0,1fr)_minmax(12rem,21rem)_minmax(9rem,12rem)]";
const unpriced = "md:grid-cols-[11rem_minmax(0,1fr)_minmax(12rem,21rem)]";
/** The columns start level, so the states of a list stand under one another whatever else a row has to say. */
const level = "md:self-start md:pt-3";

/**
 * One deal in a list, a quote or an order: its goods on their ground, what they are, how far it has come and what it
 * costs. A line parts it from the next; the whole of it is the way in.
 */
export function DealRow({
  href,
  label,
  picture,
  title,
  meta,
  place,
  state,
  note,
  amount,
  settled,
  extra,
  waiting = false,
  ref,
}: DealRowProps) {
  const step = place && stepOf(place);
  return (
    <article
      ref={ref}
      className={cn(
        rowGrid,
        amount === undefined ? unpriced : priced,
        "group before:bg-bg-subtle relative isolate items-center py-4 before:absolute before:inset-y-0 before:-right-4 before:-left-4 before:-z-10 before:rounded-[var(--r-md)] before:opacity-0 before:transition-opacity hover:before:opacity-100",
      )}
    >
      <GoodsPicture
        {...picture}
        sizes="(min-width: 2200px) 272px, 176px"
        tall={0.84}
        rise={0.07}
        className="h-24 rounded-[var(--r-sm)] md:h-32"
      />
      <div className={cn("min-w-0", level)}>
        <h3 className="text-read line-clamp-2 font-semibold text-pretty">
          <Link
            href={href}
            className="after:absolute after:inset-0 focus-visible:outline-none focus-visible:after:outline-2 focus-visible:after:-outline-offset-2"
          >
            {title}
            <span className="sr-only">. {label}</span>
          </Link>
        </h3>
        <p className="text-note text-ink-secondary mt-0.5 tabular-nums">{meta}</p>
        {extra ? <div className="relative z-10 w-fit">{extra}</div> : null}
      </div>
      <div className={cn("col-start-2 min-w-0 md:col-start-auto", level)}>
        <p className="flex items-baseline justify-between gap-4">
          <span className={cn("text-support font-semibold", waiting && "text-warning-ink")}>
            {state}
          </span>
          {step ? (
            <span aria-hidden="true" className="text-note text-ink-secondary shrink-0 tabular-nums">
              {step}
            </span>
          ) : null}
        </p>
        {place ? <PathLine place={place} className="mt-2" /> : null}
        {note ? (
          <p className="text-note text-ink-secondary mt-1.5 text-pretty tabular-nums">{note}</p>
        ) : null}
      </div>
      {amount === undefined ? null : (
        <div
          className={cn("col-start-2 min-w-0 tabular-nums md:col-start-auto md:text-right", level)}
        >
          {amount ? <p className="text-support font-semibold whitespace-nowrap">{amount}</p> : null}
          {settled ? <p className="text-note text-ink-secondary">{settled}</p> : null}
        </div>
      )}
    </article>
  );
}

/** Where rows will stand, while they are read. */
export function DealRowsSkeleton({ label, rows = 4 }: { label: string; rows?: number }) {
  return (
    <div role="status" aria-label={label}>
      {Array.from({ length: rows }, (_, index) => (
        <div
          key={index}
          aria-hidden="true"
          className={cn(
            rowGrid,
            priced,
            "animate-pulse items-center py-4 motion-reduce:animate-none",
          )}
        >
          <span className="bg-bg-muted h-24 rounded-[var(--r-sm)] md:h-32" />
          <span className="bg-bg-muted h-5 w-3/5 rounded-[var(--r-sm)]" />
          <span className="bg-bg-muted hidden h-5 rounded-[var(--r-sm)] md:block" />
          <span className="bg-bg-muted hidden h-5 rounded-[var(--r-sm)] md:block" />
        </div>
      ))}
    </div>
  );
}
