import Image from "next/image";

import { cn } from "@/lib/cn";
import { PRINT_METHODS } from "@/content/pages/print-methods";

import { ContentSection } from "./content-section";
import { contentContainer, RelatedLinks } from "./page-frame";
import { LayoutDiagram } from "./print-diagrams";
import { PrintMarks } from "./print-marks";

import type { ReactNode } from "react";

/**
 * The print-method page: the methods compared side by side, where the artwork goes on a cup, and which goods take
 * which method. `comparison` and `matrix` are the two blocks whose figures come from the back end.
 */
export function PrintMethodsPage({
  comparison,
  matrix,
}: {
  comparison: ReactNode;
  matrix: ReactNode;
}) {
  const { compare, layouts, options, choice } = PRINT_METHODS;
  return (
    <div data-tone="indigo" className="bg-bg-surface text-ink-primary">
      <PrintMarks />
      <div className="m-over bg-bg-surface">
        <div className={cn(contentContainer, "pt-12 pb-4")}>
          <ContentSection id={compare.id} title={compare.title} wide plain>
            {comparison}
          </ContentSection>
        </div>

        <section
          id={layouts.id}
          aria-labelledby={`${layouts.id}-title`}
          className="bg-print-indigo text-stock-paper mt-4 scroll-mt-[var(--header-h)] [--ink-mark:var(--print-pale)]"
        >
          <div className={cn(contentContainer, "grid grid-cols-12 items-center gap-x-6 py-16")}>
            <div className="col-span-8 pr-10">
              <h2
                id={`${layouts.id}-title`}
                className="heading-serif mb-10 text-[2.875rem] leading-[3.375rem]"
              >
                {layouts.title}
              </h2>
              <ul className="grid grid-cols-3 gap-x-8">
                {layouts.items.map((layout) => (
                  <li key={layout.code}>
                    <LayoutDiagram code={layout.code} className="w-full" />
                    <h3 className="mt-4 text-lg font-semibold">{layout.name}</h3>
                    <p className="mt-1 text-[0.9375rem] leading-6 text-pretty">{layout.text}</p>
                  </li>
                ))}
              </ul>
            </div>
            <div className="relative col-span-4 aspect-[4/3]">
              <Image
                src={layouts.picture.src}
                alt={layouts.picture.alt}
                fill
                sizes="33vw"
                className="object-cover"
              />
            </div>
          </div>
        </section>

        <div className={cn(contentContainer, "py-16")}>
          <ContentSection id={options.id} title={options.title} wide plain>
            {matrix}
          </ContentSection>
          <ContentSection id={choice.id} title={choice.title}>
            <div className="text-read text-ink-primary space-y-4">
              {choice.text.map((text) => (
                <p key={text}>{text}</p>
              ))}
            </div>
          </ContentSection>
        </div>
        <RelatedLinks links={PRINT_METHODS.related} />
      </div>
    </div>
  );
}
