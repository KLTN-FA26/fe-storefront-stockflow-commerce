import { cn } from "@/lib/cn";

import { RichText } from "./rich-text";

import type { Choice, ContentBlock } from "@/content/types";

/** Alternatives side by side, each under its own length of rule; the word that joins them stands where the rule breaks. */
export function Choices({ items, joint }: { items: readonly Choice[]; joint?: string }) {
  return (
    <ul
      className={cn("grid grid-rows-[auto_auto_1fr]", joint ? "gap-x-24" : "gap-x-10")}
      style={{ gridTemplateColumns: `repeat(${items.length}, minmax(0, 1fr))` }}
    >
      {items.map(({ title, figure, text, rows, items: list }, index) => (
        <li
          key={title}
          className="border-ink-primary relative row-span-3 grid grid-rows-subgrid border-t-2 pt-5"
        >
          {joint && index > 0 ? (
            <span className="text-support absolute top-0 -left-24 w-24 -translate-y-1/2 text-center">
              {joint}
            </span>
          ) : null}
          <h3 className={cn("heading-page", figure ? "text-sub" : "text-section")}>{title}</h3>
          <p className="heading-page text-accent text-chapter tabular-nums">{figure}</p>
          <div>
            {text ? (
              <p className="text-read mt-3 max-w-[34rem] text-pretty">
                <RichText text={text} />
              </p>
            ) : null}
            {rows ? (
              <dl className="mt-4 space-y-4">
                {rows.map((row) => (
                  <div key={row.label}>
                    <dt className="text-note text-ink-secondary">{row.label}</dt>
                    <dd className="text-support text-pretty">
                      <RichText text={row.text} />
                    </dd>
                  </div>
                ))}
              </dl>
            ) : null}
            {list ? (
              <ul className="divide-border-default mt-4 divide-y">
                {list.map((item) => (
                  <li key={item} className="text-support py-3 text-pretty first:pt-0">
                    <RichText text={item} />
                  </li>
                ))}
              </ul>
            ) : null}
          </div>
        </li>
      ))}
    </ul>
  );
}

const HATCH =
  "bg-[repeating-linear-gradient(135deg,var(--border-strong)_0_2px,transparent_2px_8px)] border-border-strong border-y";

/** An order in time: hatched where the thing cannot be done, solid where it can. */
export function Stages({ items }: Pick<Extract<ContentBlock, { kind: "stages" }>, "items">) {
  return (
    <ol
      className="grid grid-rows-[auto_2.5rem_auto]"
      style={{
        gridTemplateColumns: items.map(({ open }) => (open ? "1.8fr" : "1.15fr")).join(" "),
      }}
    >
      {items.map(({ when, open, answer, text }) => (
        <li key={when} className="row-span-3 grid grid-rows-subgrid">
          <p className="text-support self-end pr-6 pb-3 text-pretty">{when}</p>
          <span aria-hidden="true" className={open ? "bg-(--ground)" : HATCH} />
          <div className="pt-4 pr-6">
            <p className={cn("heading-page text-section", open || "text-ink-secondary")}>
              {answer}
            </p>
            {text ? (
              <p className="text-read mt-2 max-w-[32rem] text-pretty">
                <RichText text={text} />
              </p>
            ) : null}
          </div>
        </li>
      ))}
    </ol>
  );
}
