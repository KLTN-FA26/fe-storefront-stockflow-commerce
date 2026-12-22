import Image from "next/image";

import { cn } from "@/lib/cn";

import { ContentBlocks } from "./content-blocks";
import { ContentSection } from "./content-section";
import { contentContainer, PageHeading, RelatedLinks } from "./page-frame";
import { RichText } from "./rich-text";

import type { ProcessPageContent, ProcessPhase, ProcessStep } from "@/content/types";

const phaseId = (index: number) => `giai-doan-${index + 1}`;

/** One step: its number, what is done and by whom, and beside it how long it may take and what the customer gets. */
function Step({ step, number }: { step: ProcessStep; number: number }) {
  return (
    <li
      id={step.id}
      className="border-border-default grid scroll-mt-[var(--header-h)] grid-cols-8 gap-x-6 border-t py-7"
    >
      <div className="col-span-5 grid grid-cols-[3rem_1fr]">
        <span
          aria-hidden="true"
          className="text-ink-tertiary text-xl leading-7 font-semibold tabular-nums"
        >
          {number}
        </span>
        <div>
          <h3 className="text-ink-primary text-xl leading-7 font-semibold">
            <span className="sr-only">Bước {number}:</span> {step.title}
          </h3>
          <p className="text-read text-ink-secondary mt-2 text-pretty">
            <RichText text={step.who} />
          </p>
        </div>
      </div>
      <dl className="col-span-3 space-y-3 text-[0.9375rem] leading-6">
        {step.yours ? (
          <div>
            <dt className="sr-only">Phần của bạn</dt>
            <dd className="text-ink-mark font-semibold">Bạn cần làm</dd>
          </div>
        ) : null}
        {step.when ? (
          <div>
            <dt className="text-ink-tertiary text-note">Thời hạn</dt>
            <dd className="text-ink-primary">
              <RichText text={step.when} />
            </dd>
          </div>
        ) : null}
        {step.get ? (
          <div>
            <dt className="text-ink-tertiary text-note">Bạn nhận được</dt>
            <dd className="text-ink-primary">
              <RichText text={step.get} />
            </dd>
          </div>
        ) : null}
      </dl>
    </li>
  );
}

function Phase({ phase, id, from }: { phase: ProcessPhase; id: string; from: number }) {
  return (
    <section
      id={id}
      aria-labelledby={`${id}-title`}
      className="grid scroll-mt-[var(--header-h)] grid-cols-12 gap-x-6 pt-16"
    >
      <div className="col-span-4 pr-10">
        <div className="sticky top-[calc(var(--header-h)+1.5rem)]">
          <h2 id={`${id}-title`} className="heading-serif text-section text-ink-primary mb-5">
            {phase.title}
          </h2>
          {phase.picture ? (
            <div className={cn("relative aspect-[4/3]", phase.picture.cut && "bg-print-moss")}>
              <Image
                src={phase.picture.src}
                alt={phase.picture.alt}
                fill
                sizes="33vw"
                className={phase.picture.cut ? "object-contain p-6" : "object-cover"}
                style={{ objectPosition: phase.picture.position ?? "50% 50%" }}
              />
            </div>
          ) : null}
        </div>
      </div>
      <ol start={from} className="border-border-default col-span-8 border-b">
        {phase.steps.map((step, index) => (
          <Step key={step.id} step={step} number={from + index} />
        ))}
      </ol>
    </section>
  );
}

/**
 * The process page: the order in four stretches, each with a picture of what happens in it and its steps beside it.
 * The strip at the top is the whole way at a glance and jumps to a stretch.
 */
export function ProcessPage({ content }: { content: ProcessPageContent }) {
  const starts = content.phases.map(
    (_, index) =>
      1 + content.phases.slice(0, index).reduce((sum, phase) => sum + phase.steps.length, 0),
  );
  return (
    <>
      <PageHeading title={content.title} summary={content.summary} />
      <nav aria-label="Các giai đoạn" className="bg-bg-subtle border-border-default border-y">
        <ol className={cn(contentContainer, "grid grid-cols-4 py-8")}>
          {content.phases.map((phase, index) => {
            const from = starts[index] ?? 1;
            return (
              <li key={phase.title} className="border-ink-primary relative border-t pt-4 pr-6">
                <span
                  aria-hidden="true"
                  className="bg-ink-primary absolute -top-[0.34rem] left-0 size-[0.625rem] rounded-full"
                />
                <a
                  href={`#${phaseId(index)}`}
                  className="text-ink-primary focus-visible:ring-accent rounded-[var(--r-sm)] text-lg font-semibold underline-offset-4 hover:underline focus-visible:ring-2 focus-visible:outline-none"
                >
                  {phase.title}
                </a>
                <p className="text-ink-secondary text-note mt-1">
                  Bước {from} đến {from + phase.steps.length - 1}
                </p>
              </li>
            );
          })}
        </ol>
      </nav>
      <div className={contentContainer}>
        {content.phases.map((phase, index) => (
          <Phase key={phase.title} phase={phase} id={phaseId(index)} from={starts[index] ?? 1} />
        ))}
      </div>
      <div className={cn(contentContainer, "pt-20 pb-20")}>
        {content.sections.map((section) => (
          <ContentSection key={section.id} id={section.id} title={section.title}>
            <ContentBlocks blocks={section.blocks} />
          </ContentSection>
        ))}
      </div>
      <RelatedLinks links={content.related} />
    </>
  );
}
