import { cn } from "@/lib/cn";

import { Choices, Stages } from "./choices";
import { DayRows, ReminderLine, TermLine } from "./day-lines";
import { Handover } from "./handover";
import { ContentLink, RichText } from "./rich-text";
import { FilledSheet } from "./sheet";

import type { ContentBlock } from "@/content/types";
import type { ReactNode } from "react";

/** Text to be read: a line of it never grows longer than the eye follows, however wide the column. */
export const readText = "text-read text-ink-primary max-w-[46rem] text-pretty";

/** A data table of the reading column: a real `<table>` with a caption read by screen readers. */
export function ContentTable({
  caption,
  head,
  rows,
  even = false,
}: {
  caption: string;
  head: readonly string[];
  rows: readonly (readonly ReactNode[])[];
  /** The first column holds as much as the second. */
  even?: boolean;
}) {
  return (
    <div>
      <table className="text-support w-full border-collapse text-left">
        <caption className="sr-only">{caption}</caption>
        <thead>
          <tr>
            {head.map((cell) => (
              <th
                key={cell}
                scope="col"
                className="text-ink-secondary border-ink-primary text-note border-b py-2 pr-6 align-bottom font-medium last:pr-0"
              >
                {cell}
              </th>
            ))}
          </tr>
        </thead>
        <tbody>
          {rows.map((row, rowIndex) => (
            // Rows are static content in a fixed order.

            <tr key={rowIndex} className="border-border-default border-b last:border-b-0">
              {row.map((cell, cellIndex) => {
                const Cell = cellIndex === 0 ? "th" : "td";
                return (
                  <Cell
                    key={cellIndex}
                    scope={cellIndex === 0 ? "row" : undefined}
                    className={cn(
                      "py-4 pr-6 align-top text-pretty tabular-nums last:pr-0",
                      cellIndex === 0
                        ? cn(
                            "text-ink-primary font-semibold",
                            even ? "w-[62%]" : head.length > 3 ? "w-[19%]" : "w-[36%]",
                          )
                        : "text-ink-primary font-normal",
                    )}
                  >
                    {cell}
                  </Cell>
                );
              })}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

/** Steps in their order: a large numeral for each, so the eye counts them before it reads. */
function Steps({ items }: { items: readonly string[] }) {
  return (
    <ol className={cn(readText, "divide-border-default -mt-2 divide-y")}>
      {items.map((item, index) => (
        <li key={item} className="grid grid-cols-[3.5rem_1fr] items-baseline py-3">
          <span aria-hidden="true" className="heading-page text-accent text-section tabular-nums">
            {index + 1}
          </span>
          <span>
            <RichText text={item} />
          </span>
        </li>
      ))}
    </ol>
  );
}

/** Rules of one kind under their names, in the measure of the page's text. */
function Register({ rows }: Pick<Extract<ContentBlock, { kind: "register" }>, "rows">) {
  return (
    <dl className="divide-border-default border-border-strong divide-y border-y">
      {rows.map(({ term, href, text }) => (
        <div key={term} className="grid grid-cols-[13rem_1fr] items-baseline gap-x-6 py-4">
          <dt className="heading-page-small">
            {href ? <ContentLink href={href}>{term}</ContentLink> : term}
          </dt>
          <dd className="text-read text-pretty">
            <RichText text={text} />
          </dd>
        </div>
      ))}
    </dl>
  );
}

/** Conditions that all have to be met: each with its tick. */
function Checks({ items }: { items: readonly string[] }) {
  return (
    <ul className="max-w-[46rem] space-y-3">
      {items.map((item) => (
        <li key={item} className="text-sub grid grid-cols-[2.75rem_1fr] font-medium text-pretty">
          <svg aria-hidden="true" viewBox="0 0 24 24" className="text-accent mt-0.5 size-6">
            <path
              d="M1.25 1.25H22.75V22.75H1.25Z"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
            />
            <path d="M6 12.5L10.5 17L18.5 7" fill="none" stroke="currentColor" strokeWidth="3" />
          </svg>
          <span>
            <RichText text={item} />
          </span>
        </li>
      ))}
    </ul>
  );
}

function Figures({ items }: Pick<Extract<ContentBlock, { kind: "figures" }>, "items">) {
  return (
    <ul className="grid grid-cols-[1.5fr_1fr_1fr] gap-x-6 py-2">
      {items.map(({ value, label }) => (
        <li key={label}>
          <p className="heading-page text-accent text-chapter whitespace-nowrap tabular-nums">
            {value}
          </p>
          <p className="text-support text-ink-secondary">{label}</p>
        </li>
      ))}
    </ul>
  );
}

function Block({
  block,
  figures,
}: {
  block: ContentBlock;
  figures: Readonly<Record<string, ReactNode>>;
}) {
  switch (block.kind) {
    case "p":
      return (
        <p className={readText}>
          <RichText text={block.text} />
        </p>
      );
    case "list":
      return block.ordered ? (
        <Steps items={block.items} />
      ) : (
        <ul className={cn(readText, "marker:text-accent list-disc space-y-3 pl-5")}>
          {block.items.map((item) => (
            <li key={item} className="pl-2">
              <RichText text={item} />
            </li>
          ))}
        </ul>
      );
    case "table":
      return (
        <ContentTable
          caption={block.caption}
          head={block.head}
          even
          rows={block.rows.map((row) => row.map((cell) => <RichText key={cell} text={cell} />))}
        />
      );
    case "register":
      return <Register rows={block.rows} />;
    case "checks":
      return <Checks items={block.items} />;
    case "figures":
      return <Figures items={block.items} />;
    case "days":
      return <DayRows items={block.items} />;
    case "reminders":
      return <ReminderLine day={block.day} marks={block.marks} />;
    case "terms":
      return <TermLine spans={block.spans} end={block.end} />;
    case "handover":
      return <Handover steps={block.steps} />;
    case "choices":
      return <Choices items={block.items} {...(block.joint ? { joint: block.joint } : {})} />;
    case "stages":
      return <Stages items={block.items} />;
    case "sheet":
      // Room for its shadow.
      return (
        <div className="py-3">
          <FilledSheet {...block.sheet} />
        </div>
      );
    case "figure":
      return figures[block.name];
  }
}

export function ContentBlocks({
  blocks,
  figures = {},
}: {
  blocks: readonly ContentBlock[];
  /** The page's own figures, by the name a `figure` block calls them. */
  figures?: Readonly<Record<string, ReactNode>>;
}) {
  return (
    <div className="space-y-5">
      {blocks.map((block, index) => (
        <Block key={`${block.kind}-${index}`} block={block} figures={figures} />
      ))}
    </div>
  );
}
