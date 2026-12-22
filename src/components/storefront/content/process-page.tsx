import { cn } from "@/lib/cn";

import { ContentBlocks } from "./content-blocks";
import { ContentSection } from "./content-section";
import { PageHeading, ReadingGrid, RelatedLinks } from "./page-frame";
import { PageToc } from "./page-toc";
import { RichText } from "./rich-text";

import type { ProcessPageContent, ProcessStep } from "@/content/types";

const FIELDS: readonly { key: "who" | "when" | "get"; label: string }[] = [
  { key: "who", label: "Ai làm" },
  { key: "when", label: "Thời hạn" },
  { key: "get", label: "Bạn nhận được" },
];

function Step({ step, number, last }: { step: ProcessStep; number: number; last: boolean }) {
  return (
    <li
      id={step.id}
      className="relative grid scroll-mt-[var(--sticky-top)] grid-cols-[3rem_1fr] gap-x-5"
    >
      {/* The rail: the number carries the order of the steps, the line joins one to the next. */}
      <div className="flex flex-col items-center" aria-hidden="true">
        <span className="border-border-strong text-ink-primary bg-bg-surface flex size-10 items-center justify-center rounded-full border font-semibold tabular-nums">
          {number}
        </span>
        {last ? null : <span className="bg-border-default mt-2 w-px flex-1" />}
      </div>
      <div className={cn("pb-10", last && "pb-0")}>
        <h2 className="font-public text-ink-primary pt-1.5 text-xl font-semibold">
          <span className="sr-only">Bước {number}:</span> {step.title}
        </h2>
        <dl className="mt-3 space-y-2">
          {FIELDS.map(({ key, label }) => {
            const value = step[key];
            if (!value) return null;
            return (
              <div key={key} className="grid grid-cols-[9rem_1fr] gap-x-4">
                <dt className="text-ink-tertiary text-note pt-0.5">{label}</dt>
                <dd className="text-read text-ink-primary">
                  <RichText text={value} />
                </dd>
              </div>
            );
          })}
        </dl>
      </div>
    </li>
  );
}

/**
 * The process page (SO-DO-TRANG.md §2): numbered steps on a vertical rail, each who does it, how long, what the
 * customer gets; then a few plain sections. No scroll animation.
 */
export function ProcessPage({ content }: { content: ProcessPageContent }) {
  const toc = [
    ...content.steps.map(({ id, title }) => ({ id, title })),
    ...content.sections.map(({ id, title }) => ({ id, title })),
  ];
  return (
    <>
      <PageHeading title={content.title} summary={content.summary} updated={content.updated} />
      <ReadingGrid
        toc={<PageToc items={toc} label="Các bước" />}
        related={<RelatedLinks links={content.related} />}
      >
        <ol aria-label="Các bước của một đơn hàng">
          {content.steps.map((step, index) => (
            <Step
              key={step.id}
              step={step}
              number={index + 1}
              last={index === content.steps.length - 1}
            />
          ))}
        </ol>
        <div className="mt-16">
          {content.sections.map((section) => (
            <ContentSection key={section.id} id={section.id} title={section.title}>
              <ContentBlocks blocks={section.blocks} />
            </ContentSection>
          ))}
        </div>
      </ReadingGrid>
    </>
  );
}
