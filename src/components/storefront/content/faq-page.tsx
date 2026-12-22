import { cn } from "@/lib/cn";

import { contentContainer, PageHeading } from "./page-frame";
import { PageToc } from "./page-toc";
import { ContentLink, RichText } from "./rich-text";

import type { FaqPageContent } from "@/content/types";

/**
 * The FAQ page: the topics on the left stay in sight, the questions run down the middle with their answers beside
 * them, all open, so a reader finds a word with the eye or with the browser's own search.
 */
export function FaqPage({ content }: { content: FaqPageContent }) {
  return (
    <>
      <PageHeading title={content.title} summary={content.summary} />
      <div className={cn(contentContainer, "grid grid-cols-12 gap-x-6 pt-4 pb-24")}>
        <aside className="col-span-3 pr-6">
          <PageToc items={content.groups.map(({ id, title }) => ({ id, title }))} label="Chủ đề" />
        </aside>
        <div className="col-span-9">
          {content.groups.map((group) => (
            <section
              key={group.id}
              id={group.id}
              aria-labelledby={`${group.id}-title`}
              className="mb-14 scroll-mt-[calc(var(--header-h)+1rem)] last:mb-0"
            >
              <h2
                id={`${group.id}-title`}
                className="heading-serif text-section text-ink-primary border-ink-primary border-b pb-4"
              >
                {group.title}
              </h2>
              <dl>
                {group.items.map((item) => (
                  <div
                    key={item.q}
                    className="border-border-default grid grid-cols-9 gap-x-6 border-b py-5"
                  >
                    <dt className="text-read text-ink-primary col-span-3 font-semibold text-pretty">
                      {item.q}
                    </dt>
                    <dd className="col-span-6">
                      <p className="text-read text-ink-primary text-pretty">
                        <RichText text={item.a} />
                      </p>
                      <p className="mt-2 text-[0.9375rem]">
                        <ContentLink href={item.link.href}>{item.link.label}</ContentLink>
                      </p>
                    </dd>
                  </div>
                ))}
              </dl>
            </section>
          ))}
        </div>
      </div>
    </>
  );
}
