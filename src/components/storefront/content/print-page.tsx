import Image from "next/image";

import { cn } from "@/lib/cn";
import { PRINT_METHODS } from "@/content/pages/print-methods";

import { ContentSection } from "./content-section";
import { contentContainer, PageHeading, RelatedLinks } from "./page-frame";
import { LayoutDiagram } from "./print-diagrams";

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
    <>
      <PageHeading
        title={PRINT_METHODS.title}
        summary={PRINT_METHODS.summary}
        picture={PRINT_METHODS.picture}
      />
      <div className={cn(contentContainer, "pt-16")}>
        <ContentSection id={compare.id} title={compare.title} wide plain>
          {comparison}
        </ContentSection>
      </div>

      <section
        id={layouts.id}
        aria-labelledby={`${layouts.id}-title`}
        className="bg-bg-subtle border-border-default mt-4 scroll-mt-[var(--header-h)] border-y"
      >
        <div className={cn(contentContainer, "grid grid-cols-12 items-center gap-x-6 py-16")}>
          <div className="col-span-8 pr-10">
            <h2
              id={`${layouts.id}-title`}
              className="heading-serif text-section text-ink-primary mb-10"
            >
              {layouts.title}
            </h2>
            <ul className="grid grid-cols-3 gap-x-8">
              {layouts.items.map((layout) => (
                <li key={layout.code}>
                  <LayoutDiagram code={layout.code} className="text-ink-primary w-full" />
                  <h3 className="text-ink-primary mt-4 text-lg font-semibold">{layout.name}</h3>
                  <p className="text-ink-secondary mt-1 text-[0.9375rem] leading-6 text-pretty">
                    {layout.text}
                  </p>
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
    </>
  );
}
