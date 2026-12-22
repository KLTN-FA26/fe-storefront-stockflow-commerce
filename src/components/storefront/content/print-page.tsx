import Image from "next/image";

import { cn } from "@/lib/cn";
import { PRINT_METHODS } from "@/content/pages/print-methods";

import { ContentSection } from "./content-section";
import { ClosingLinks, contentContainer } from "./page-frame";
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
    <div data-ground="indigo" className="bg-bg-surface text-ink-primary">
      <PrintMarks />
      <div data-stop="" className="page-screen flex flex-col justify-center">
        <div className={cn(contentContainer, "py-6")}>
          <ContentSection id={compare.id} title={compare.title} wide plain>
            {comparison}
          </ContentSection>
        </div>
      </div>

      <section
        id={layouts.id}
        data-stop=""
        aria-labelledby={`${layouts.id}-title`}
        className="page-screen bg-print-indigo text-stock-paper relative flex scroll-mt-[var(--header-h)] flex-col justify-center [--ink-mark:var(--print-pale)]"
      >
        <div className={cn(contentContainer, "grid grid-cols-12 items-center gap-x-6 py-10")}>
          <div className="col-span-8 pr-10">
            <h2
              id={`${layouts.id}-title`}
              className="heading-serif big:mb-16 big:text-[3.75rem] big:leading-[4.25rem] mb-10 text-[2.875rem] leading-[3.375rem]"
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
        </div>
        <div className="absolute inset-y-0 right-0 w-[34%]">
          <Image
            src={layouts.picture.src}
            alt={layouts.picture.alt}
            fill
            sizes="60vw"
            className="object-cover"
          />
        </div>
      </section>

      <section
        id={options.id}
        data-stop=""
        aria-labelledby={`${options.id}-title`}
        className="page-screen flex scroll-mt-[var(--header-h)] flex-col justify-center"
      >
        <div className={cn(contentContainer, "grid grid-cols-12 gap-x-6 py-8")}>
          <div className="col-span-4 pr-8">
            <h2 id={`${options.id}-title`} className="heading-serif text-section">
              {options.title}
            </h2>
            <section id={choice.id} aria-labelledby={`${choice.id}-title`} className="mt-10">
              <h3 id={`${choice.id}-title`} className="heading-serif-small">
                {choice.title}
              </h3>
              <div className="mt-3 space-y-3 text-base leading-7">
                {choice.text.map((text) => (
                  <p key={text} className="text-pretty">
                    {text}
                  </p>
                ))}
              </div>
            </section>
          </div>
          <div className="col-span-8">{matrix}</div>
        </div>
      </section>
      <ClosingLinks links={PRINT_METHODS.related} />
    </div>
  );
}
