import type { ReactNode } from "react";

/**
 * One h2 section of a content page. `scroll-mt` keeps the heading clear of the sticky header when the table of
 * contents jumps to it; more room above a heading than below it.
 */
export function ContentSection({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="scroll-mt-[var(--sticky-top)] pt-14 first:pt-0"
    >
      <h2
        id={`${id}-title`}
        className="font-public text-section text-ink-primary mb-5 font-semibold text-balance"
      >
        {title}
      </h2>
      {children}
    </section>
  );
}
