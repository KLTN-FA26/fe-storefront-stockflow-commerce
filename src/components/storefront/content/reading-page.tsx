import { isSlotSection, type ReadingPageContent } from "@/content/types";

import { ContentBlocks } from "./content-blocks";
import { ContentSection } from "./content-section";
import { ReadingGrid, RelatedLinks } from "./page-frame";
import { PageToc } from "./page-toc";

import type { ReactNode } from "react";

/** What a slot section draws: its body; the page gives it its heading. */
export type SlotRenderer = () => ReactNode;

/** The sections with their table of contents, and the pages to read next. */
export function ReadingBody({
  content,
  slots = {},
  figures = {},
}: {
  content: ReadingPageContent;
  slots?: Readonly<Record<string, SlotRenderer>>;
  /** What a section shows above its text, by the section's id. */
  figures?: Readonly<Record<string, ReactNode>>;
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
              <>
                {figures[section.id]}
                <ContentBlocks blocks={section.blocks} />
              </>
            )}
          </ContentSection>
        ))}
      </ReadingGrid>
      <RelatedLinks links={content.related} />
    </>
  );
}
