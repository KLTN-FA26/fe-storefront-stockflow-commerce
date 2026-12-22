import { cn } from "@/lib/cn";

import { contentContainer } from "./page-frame";
import { RichText } from "./rich-text";

import type { KeyFacts } from "@/content/types";

const COLUMNS: Readonly<Record<number, string>> = {
  2: "lg:grid-cols-2",
  3: "lg:grid-cols-3",
  4: "lg:grid-cols-4",
};

/**
 * What a reader came for, before any detail: a row of answers under one rule. Facts that follow one another in time
 * stand on a line with a mark where each begins.
 */
export function KeyFactRow({ facts }: { facts: KeyFacts }) {
  const { id, title, inOrder, items, foot } = facts;
  const List = inOrder ? "ol" : "ul";
  return (
    <section
      id={id}
      aria-label={title}
      className="bg-bg-subtle border-border-default scroll-mt-[var(--header-h)] border-y"
    >
      <div className={cn(contentContainer, "py-14")}>
        <h2 className="heading-serif text-section text-ink-primary mb-8">{title}</h2>
        <List className={cn("grid gap-y-8", COLUMNS[items.length] ?? "lg:grid-cols-3")}>
          {items.map((item) => (
            <li
              key={item.label}
              className={cn(
                "relative border-t pt-5 pr-8",
                inOrder ? "border-ink-primary" : "border-border-strong",
              )}
            >
              {inOrder ? (
                <span
                  aria-hidden="true"
                  className="bg-ink-primary absolute -top-[0.34rem] left-0 z-1 size-[0.625rem] rounded-full"
                />
              ) : null}
              <p className="text-ink-secondary text-note">{item.label}</p>
              <p className="text-ink-primary heading-serif mt-1 text-[2.25rem] leading-[2.75rem] tabular-nums">
                {item.value}
              </p>
              {item.note ? (
                <p className="text-ink-secondary mt-2 max-w-[24rem] text-[0.9375rem] leading-6 text-pretty">
                  <RichText text={item.note} />
                </p>
              ) : null}
            </li>
          ))}
        </List>
        {foot ? (
          <p className="text-ink-secondary mt-8 max-w-[52rem] text-[0.9375rem] leading-6 text-pretty">
            <RichText text={foot} />
          </p>
        ) : null}
      </div>
    </section>
  );
}
