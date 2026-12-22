import { cn } from "@/lib/cn";
import { isSlotSection, type ContentBlock, type ReadingPageContent } from "@/content/types";

import { ContentBlocks } from "./content-blocks";
import { ReadingGrid } from "./page-frame";
import { PageToc } from "./page-toc";
import { RichText } from "./rich-text";
import { Unbroken, withUnits } from "./unbroken";

import type { ReactNode } from "react";

/** What a slot section draws: its body; the page gives it its heading. */
export type SlotRenderer = () => ReactNode;

/** What is drawn across the page; everything else is text and stands in the text's column. */
const WIDE: ReadonlySet<ContentBlock["kind"]> = new Set([
  "days",
  "reminders",
  "terms",
  "handover",
  "choices",
  "stages",
  "figure",
  "table",
]);

/** The blocks in runs: a wide one alone, the text between two of them together. */
function runs(blocks: readonly ContentBlock[]): { wide: boolean; blocks: ContentBlock[] }[] {
  const all: { wide: boolean; blocks: ContentBlock[] }[] = [];
  for (const block of blocks) {
    const wide = WIDE.has(block.kind);
    const last = all.at(-1);
    if (last && !wide && !last.wide) last.blocks.push(block);
    else all.push({ wide, blocks: [block] });
  }
  return all;
}

/** The rule of a section; one with a link in it is set as text, any other as a heading is. */
const Point = ({ text }: { text: string }) =>
  text.includes("](") ? <RichText text={text} /> : <Unbroken text={withUnits(text)} />;

/**
 * The sections with their table of contents. The left margin names the subject, the large sentence beside it is the
 * rule, and what follows is the detail, in the form its content has. A section on the page's own ground runs from edge
 * to edge; a hairline stands only between two sections of plain text, where nothing else parts them.
 */
export function ReadingBody({
  content,
  slots = {},
  figures = {},
}: {
  content: ReadingPageContent;
  slots?: Readonly<Record<string, SlotRenderer>>;
  /** The page's own figures, by the name a `figure` block calls them. */
  figures?: Readonly<Record<string, ReactNode>>;
}) {
  const sections = content.sections
    .filter((section) => !isSlotSection(section) || slots[section.slot])
    .map((section) => {
      const parts = isSlotSection(section) ? [] : runs(section.blocks);
      return { section, parts, plain: !section.ground && !parts.some((part) => part.wide) };
    });
  return (
    <ReadingGrid
      toc={<PageToc items={sections.map(({ section: { id, title } }) => ({ id, title }))} />}
    >
      {sections.map(({ section, parts, plain }, index) => {
        const { id, title, point, figure, ground } = section;
        const lead = parts[0] && !parts[0].wide ? parts[0] : null;
        return (
          <section
            key={id}
            id={id}
            aria-labelledby={`${id}-title`}
            data-band={ground ? "" : undefined}
            className={cn(
              "relative grid scroll-mt-[var(--header-h)] grid-cols-9 gap-x-6",
              ground
                ? "text-ink-primary before:bg-bg-surface my-6 py-20 before:absolute before:-inset-x-[100vw] before:inset-y-0 first:mt-0"
                : plain
                  ? "py-11"
                  : "py-14",
              plain && index > 0 && sections[index - 1]?.plain && "border-border-strong border-t",
            )}
          >
            <div className="relative col-span-3 pr-6">
              <h2
                id={`${id}-title`}
                className={cn("heading-page-small text-accent", ground ? "pt-2.5" : "pt-1")}
              >
                <Unbroken text={title} />
              </h2>
              {figure ? (
                <p className="heading-page text-chapter mt-3 tabular-nums">{figure}</p>
              ) : null}
            </div>
            <div className="relative col-span-6 min-w-0">
              {point ? (
                <p
                  className={cn(
                    "heading-page text-ink-primary",
                    ground ? "text-chapter" : "text-section",
                  )}
                >
                  <Point text={point} />
                </p>
              ) : null}
              {isSlotSection(section) ? (
                <div className={point ? "mt-5" : ""}>{slots[section.slot]?.()}</div>
              ) : lead ? (
                <div className={point ? (lead.blocks[0]?.kind === "sheet" ? "mt-5" : "mt-4") : ""}>
                  <ContentBlocks blocks={lead.blocks} />
                </div>
              ) : null}
            </div>
            {parts.slice(lead ? 1 : 0).map((part, at) => (
              <div
                key={at}
                className={cn(
                  "relative min-w-0",
                  part.wide ? "col-span-9 mt-12" : "col-span-6 col-start-4 mt-10",
                )}
              >
                <ContentBlocks blocks={part.blocks} figures={figures} />
              </div>
            ))}
          </section>
        );
      })}
    </ReadingGrid>
  );
}
