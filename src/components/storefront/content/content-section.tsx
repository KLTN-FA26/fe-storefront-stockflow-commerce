import { cn } from "@/lib/cn";

import { Unbroken } from "./unbroken";

import type { ReactNode } from "react";

/**
 * One h2 section of a public page: a hairline, the heading in the margin, the text beside it, so the headings read
 * down the left edge like the entries of a contract. The space above belongs to the section before, so an anchor lands
 * with the heading right under the sticky header.
 */
export function ContentSection({
  id,
  title,
  children,
  wide = false,
  plain = false,
}: {
  id: string;
  title: string;
  children: ReactNode;
  /** The body needs the whole width (a comparison table): the heading stands above it. */
  wide?: boolean;
  /** No rule above: the section opens the page or a band. */
  plain?: boolean;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className={cn(
        "mb-12 scroll-mt-[var(--header-h)] pt-6 last:mb-0",
        plain ? "" : "border-border-default border-t",
        wide ? "" : "grid gap-x-6 gap-y-5 lg:grid-cols-9",
      )}
    >
      <h2
        id={`${id}-title`}
        className={cn(
          "text-ink-primary",
          wide ? "heading-serif text-section mb-6" : "heading-serif-small lg:col-span-3 lg:pr-4",
        )}
      >
        <Unbroken text={title} />
      </h2>
      {wide ? children : <div className="min-w-0 lg:col-span-6">{children}</div>}
    </section>
  );
}
