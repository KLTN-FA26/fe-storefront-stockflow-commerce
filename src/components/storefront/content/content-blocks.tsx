import { cn } from "@/lib/cn";

import { RichText } from "./rich-text";

import type { ContentBlock } from "@/content/types";
import type { ReactNode } from "react";

export const readText = "text-read text-ink-primary";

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
    <div className="border-border-default overflow-x-auto rounded-[var(--r-md)] border">
      <table className="text-note w-full border-collapse text-left">
        <caption className="sr-only">{caption}</caption>
        <thead className="bg-bg-subtle">
          <tr>
            {head.map((cell) => (
              <th
                key={cell}
                scope="col"
                className="text-ink-primary border-border-default border-b px-4 py-3 align-bottom font-semibold"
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
                      "px-4 py-3 align-top tabular-nums",
                      cellIndex === 0
                        ? "text-ink-primary font-medium"
                        : "text-ink-secondary font-normal",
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
          const List = block.ordered ? "ol" : "ul";
          return (
            <List
              key={key}
              className={cn(
                readText,
                "marker:text-ink-tertiary space-y-2 pl-6",
                block.ordered ? "list-decimal" : "list-disc",
              )}
            >
              {block.items.map((item) => (
                <li key={item} className="pl-1">
                  <RichText text={item} />
                </li>
              ))}
            </List>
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
