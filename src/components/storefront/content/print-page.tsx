import { cn } from "@/lib/cn";
import { onTone } from "@/constants/tones";
import { PRINT_METHODS } from "@/content/pages/print-methods";

import { PageInk } from "../home/page-ink";
import css from "./methods/methods.module.css";
import { Oranges } from "./methods/oranges";
import { PageEnding } from "./page-ending";
import { contentContainer, UpdatedLine } from "./page-frame";

import type { ReactNode } from "react";

/**
 * The print-method page: one orange printed four ways, the same four from so near that one sees the ink, and where on
 * the goods a print may go. `comparison` and `matrix` are the two blocks whose figures come from the back end.
 */
export function PrintMethodsPage({
  comparison,
  matrix,
}: {
  comparison: ReactNode;
  matrix: ReactNode;
}) {
  const { compare, layouts, choice } = PRINT_METHODS;
  return (
    <PageInk of="printMethods">
      <div {...onTone("paper")} className={cn(css.page, "bg-bg-surface text-ink-primary")}>
        <div data-head="paper">
          <Oranges />
          <section
            id={compare.id}
            data-stop=""
            aria-labelledby={`${compare.id}-title`}
            className="page-screen relative flex scroll-mt-[var(--header-h)] flex-col"
          >
            <h2 id={`${compare.id}-title`} className="sr-only">
              {compare.title}
            </h2>
            {comparison}
          </section>
        </div>
        <section
          id={layouts.id}
          data-stop=""
          data-head="night"
          {...onTone("night")}
          aria-labelledby={`${layouts.id}-title`}
          className="page-screen bg-bg-surface text-ink-primary relative flex scroll-mt-[var(--header-h)] flex-col"
        >
          <div className="my-auto pt-8 pb-4">
            <div className={cn(contentContainer, "mb-[clamp(1rem,5svh,3.5rem)] text-center")}>
              <h2 id={`${layouts.id}-title`} className="heading-page text-chapter">
                {layouts.title}
              </h2>
              <p id={choice.id} className="text-lead mt-1 text-pretty">
                {choice.text}
              </p>
            </div>
            {matrix}
          </div>
          <UpdatedLine
            date={PRINT_METHODS.updated}
            className="pb-[clamp(0.75rem,2svh,1.5rem)] text-center"
          />
        </section>
        <PageEnding from="printMethods" />
      </div>
    </PageInk>
  );
}
