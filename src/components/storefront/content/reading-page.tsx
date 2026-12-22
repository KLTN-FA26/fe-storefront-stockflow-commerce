import { isSlotSection, type ReadingPageContent } from "@/content/types";

import { ContentBlocks } from "./content-blocks";
import { ContentSection } from "./content-section";
import { PageHeading, ReadingGrid, RelatedLinks } from "./page-frame";
import { PageToc } from "./page-toc";

import type { ReactNode } from "react";

/** What a slot section draws: the data block with its own heading, or nothing while the data is missing. */
export type SlotRenderer = (section: { id: string; title: string }) => ReactNode;

/**
 * The reading page (SO-DO-TRANG.md §2): about, products, materials, print methods, design guide, print samples,
 * payment, cancellation, delivery, returns, terms, privacy. The page passes a renderer for every slot its content
 * names; a slot without one is left out.
 */
export function ReadingPage({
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
      <PageHeading title={content.title} summary={content.summary} updated={content.updated} />
      <ReadingGrid
        toc={<PageToc items={sections.map(({ id, title }) => ({ id, title }))} />}
        related={<RelatedLinks links={content.related} />}
      >
        {sections.map((section) =>
          isSlotSection(section) ? (
            <SlotOutlet key={section.id} render={slots[section.slot]} section={section} />
          ) : (
            <ContentSection key={section.id} id={section.id} title={section.title}>
              <ContentBlocks blocks={section.blocks} />
            </ContentSection>
          ),
        )}
      </ReadingGrid>
    </>
  );
}

function SlotOutlet({
  render,
  section,
}: {
  render: SlotRenderer | undefined;
  section: { id: string; title: string };
}) {
  return render ? render({ id: section.id, title: section.title }) : null;
}
