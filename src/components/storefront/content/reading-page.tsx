import Image from "next/image";

import { isSlotSection, type ReadingPageContent } from "@/content/types";

import { ContentBlocks } from "./content-blocks";
import { ContentSection } from "./content-section";
import { KeyFactRow } from "./key-facts";
import { PageHeading, ReadingGrid, RelatedLinks, type Picture } from "./page-frame";
import { PageToc } from "./page-toc";

import type { ReactNode } from "react";

/** What a slot section draws: its body; the page gives it its heading. */
export type SlotRenderer = () => ReactNode;

/**
 * The reading page, for looking things up: the answer, the key figures, then the detail with a table of contents. The
 * policies use it bare; a guide passes a picture for its head. The page passes a renderer for every slot its content
 * names; a slot without one is left out.
 */
export function ReadingPage({
  content,
  picture,
  cover,
  slots = {},
}: {
  content: ReadingPageContent;
  picture?: Picture;
  /** A photograph across the whole window under the head. */
  cover?: Picture;
  slots?: Readonly<Record<string, SlotRenderer>>;
}) {
  return (
    <>
      <PageHeading
        title={content.title}
        summary={content.summary}
        updated={content.updated}
        {...(picture ? { picture } : {})}
      />
      {cover ? (
        <div className="relative h-[24rem]">
          <Image
            src={cover.src}
            alt={cover.alt}
            fill
            priority
            sizes="100vw"
            className="object-cover"
            style={{ objectPosition: cover.position ?? "50% 50%" }}
          />
        </div>
      ) : null}
      {content.key ? <KeyFactRow facts={content.key} /> : null}
      <ReadingBody content={content} slots={slots} />
    </>
  );
}

/** The sections with their table of contents, and the pages to read next. */
export function ReadingBody({
  content,
  slots = {},
}: {
  content: ReadingPageContent;
  slots?: Readonly<Record<string, SlotRenderer>>;
}) {
  const sections = content.sections.filter(
    (section) => !isSlotSection(section) || slots[section.slot],
  );
  return (
    <>
      <ReadingGrid toc={<PageToc items={sections.map(({ id, title }) => ({ id, title }))} />}>
        {sections.map((section) => (
          <ContentSection key={section.id} id={section.id} title={section.title}>
            {isSlotSection(section) ? (
              slots[section.slot]?.()
            ) : (
              <ContentBlocks blocks={section.blocks} />
            )}
          </ContentSection>
        ))}
      </ReadingGrid>
      <RelatedLinks links={content.related} />
    </>
  );
}
