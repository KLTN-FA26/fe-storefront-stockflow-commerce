import { onTone } from "@/constants/tones";
import { DESIGN_GUIDE } from "@/content/pages/design-guide";
import { cn } from "@/lib/cn";

import { flush } from "../../ems";
import { contentContainer } from "../page-frame";
import { Unbroken } from "../unbroken";

/** What the check finds before a design is handed in: what stops it, large, beside what is only pointed out. */
export function Checks() {
  const { id, title, groups, depends } = DESIGN_GUIDE.checks;
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      data-head="slate"
      {...onTone("slate")}
      className="bg-bg-surface text-ink-primary scroll-mt-[var(--header-h)]"
    >
      <div
        className={cn(
          contentContainer,
          "page-screen grid grid-cols-[calc(46*var(--u))_1fr] content-between gap-x-[calc(4*var(--u))] gap-y-[calc(2*var(--u))] pt-[calc(2.4*var(--u))] pb-[calc(3*var(--u))]",
        )}
      >
        <h2 id={`${id}-title`} className="heading-page text-section col-span-2">
          {title}
        </h2>
        {groups.map(({ verdict, means, items }, index) => (
          <div key={verdict}>
            <h3 className="heading-page text-figure" style={flush(verdict)}>
              {verdict}
            </h3>
            <p className="text-lead mt-[var(--u)]">{means}</p>
            <ul
              className={cn(
                "divide-border-strong border-ink-primary mt-[calc(1.6*var(--u))] divide-y border-t-2",
                index === 0 ? "text-sub" : "text-read",
              )}
            >
              {items.map((item) => (
                <li key={item} className="py-[calc(0.7*var(--u))] leading-[calc(1.9*var(--u))]">
                  <Unbroken text={item} />
                </li>
              ))}
            </ul>
          </div>
        ))}
        <p className="text-read col-span-2 text-pretty">
          <Unbroken text={depends} />
        </p>
      </div>
    </section>
  );
}
