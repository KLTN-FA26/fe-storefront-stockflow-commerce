import { ChevronDown } from "lucide-react";

import { ContentSection } from "./content-section";
import { PageHeading, ReadingGrid } from "./page-frame";
import { PageToc } from "./page-toc";
import { ContentLink, RichText } from "./rich-text";

import type { FaqPageContent } from "@/content/types";

/**
 * The FAQ page (SO-DO-TRANG.md §2): questions grouped by topic, each a native `details` (keyboard and screen readers
 * work without script), each answer ending with the page that states the rule.
 */
export function FaqPage({ content }: { content: FaqPageContent }) {
  return (
    <>
      <PageHeading title={content.title} summary={content.summary} updated={content.updated} />
      <ReadingGrid
        toc={
          <PageToc items={content.groups.map(({ id, title }) => ({ id, title }))} label="Chủ đề" />
        }
        related={null}
      >
        {content.groups.map((group) => (
          <ContentSection key={group.id} id={group.id} title={group.title}>
            <div className="border-border-default divide-border-default divide-y border-y">
              {group.items.map((item) => (
                <details key={item.q} className="group">
                  <summary className="text-read text-ink-primary hover:text-accent focus-visible:ring-accent flex min-h-11 cursor-pointer list-none items-center justify-between gap-4 py-4 font-medium focus-visible:ring-2 focus-visible:outline-none [&::-webkit-details-marker]:hidden">
                    {item.q}
                    <ChevronDown
                      aria-hidden="true"
                      className="text-ink-tertiary size-5 shrink-0 transition-transform group-open:rotate-180"
                    />
                  </summary>
                  <div className="space-y-3 pb-5">
                    <p className="text-read text-ink-secondary">
                      <RichText text={item.a} />
                    </p>
                    <p className="text-note">
                      <ContentLink href={item.link.href}>{item.link.label}</ContentLink>
                    </p>
                  </div>
                </details>
              ))}
            </div>
          </ContentSection>
        ))}
      </ReadingGrid>
    </>
  );
}
