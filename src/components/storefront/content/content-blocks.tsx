import { cn } from "@/lib/cn";

import { RichText } from "./rich-text";

import type { ContentBlock } from "@/content/types";
import type { ReactNode } from "react";

/** Text to be read: a line of it never grows longer than the eye follows, however wide the column. */
export const readText = "text-read text-ink-primary max-w-[46rem] text-pretty";

/** A data table of the reading column: a real `<table>` with a caption read by screen readers. */
export function ContentTable({
  caption,
  head,
  rows,
}: {
  caption: string;
  head: readonly string[];
  rows: readonly (readonly ReactNode[])[];
}) {
  return (
    <div>
      <table className="w-full border-collapse text-left text-base leading-7">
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
                            head.length > 3 ? "w-[19%]" : "w-[36%]",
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
          <span
            aria-hidden="true"
            className="heading-serif text-accent text-[2.25rem] leading-10 tabular-nums"
          >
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

export function ContentBlocks({ blocks }: { blocks: readonly ContentBlock[] }) {
  return (
    <div className="space-y-5">
      {blocks.map((block, index) => {
        const key = `${block.kind}-${index}`;
        if (block.kind === "p") {
          return (
            <p key={key} className={readText}>
              <RichText text={block.text} />
            </p>
          );
        }
        if (block.kind === "list") {
          return block.ordered ? (
            <Steps key={key} items={block.items} />
          ) : (
            <ul key={key} className={cn(readText, "marker:text-accent list-disc space-y-3 pl-5")}>
              {block.items.map((item) => (
                <li key={item} className="pl-2">
                  <RichText text={item} />
                </li>
              ))}
            </ul>
          );
        }
        return (
          <ContentTable
            key={key}
            caption={block.caption}
            head={block.head}
            rows={block.rows.map((row) => row.map((cell) => <RichText key={cell} text={cell} />))}
          />
        );
      })}
    </div>
  );
}
