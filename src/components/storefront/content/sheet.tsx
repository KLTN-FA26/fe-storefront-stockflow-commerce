import { cn } from "@/lib/cn";

import { RichText } from "./rich-text";

import type { SampleSheet } from "@/content/types";
import type { ReactNode } from "react";

/** A sheet of paper lying on the page, headed and marked as a sample: nothing on it is anybody's data. */
export function Sheet({
  title,
  className,
  children,
}: {
  title: string;
  className?: string;
  children: ReactNode;
}) {
  return (
    <div
      data-sheet=""
      className={cn(
        "bg-bg-surface text-ink-primary px-9 pt-7 pb-8 [filter:drop-shadow(var(--sh-leaf))]",
        className,
      )}
    >
      <p className="border-ink-primary flex items-baseline justify-between gap-x-6 border-b-2 pb-3">
        <span className="heading-page-small">{title}</span>
        <span className="text-note text-ink-secondary">Mẫu</span>
      </p>
      {children}
    </div>
  );
}

/** A sheet whose fields are filled in with the rule for them, or that has boxes still to be ticked. */
export function FilledSheet({ title, rows, options, foot }: SampleSheet) {
  return (
    <Sheet title={title} className="max-w-[40rem]">
      {rows ? (
        <dl className="divide-border-default divide-y">
          {rows.map((row) => (
            <div key={row.label} className="grid grid-cols-[9rem_1fr] items-baseline gap-x-5 py-3">
              <dt className="text-note text-ink-secondary">{row.label}</dt>
              <dd className="text-support font-medium text-pretty">
                <RichText text={row.text} />
              </dd>
            </div>
          ))}
        </dl>
      ) : null}
      {options ? (
        <div className="pt-4">
          {options.label ? (
            <p className="text-note text-ink-secondary mb-2">{options.label}</p>
          ) : null}
          <ul className="space-y-2">
            {options.items.map((item) => (
              <li key={item} className="text-support flex items-center gap-x-3.5 font-medium">
                <span
                  aria-hidden="true"
                  className={cn(
                    "border-ink-primary size-5 shrink-0 border-2",
                    options.round && "rounded-full",
                  )}
                />
                {item}
              </li>
            ))}
          </ul>
        </div>
      ) : null}
      {foot ? (
        <p className="border-border-strong text-support mt-4 border-t pt-4 text-pretty">
          <RichText text={foot} />
        </p>
      ) : null}
    </Sheet>
  );
}
