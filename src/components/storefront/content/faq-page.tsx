import { cn } from "@/lib/cn";
import { FAQ } from "@/content/pages/faq";

import { Opening } from "./opening";
import { contentContainer, ReadingStretch, UpdatedLine } from "./page-frame";
import { PageToc } from "./page-toc";
import { ContentLink, RichText } from "./rich-text";

/**
 * The FAQ: its topics are the opening, set as large as the window and each a way in. Below, every answer stands open
 * beside its question, so a reader finds a word with the eye or with the browser's own search.
 */
export function FaqPage() {
  const { title, summary, groups, updated } = FAQ;
  return (
    <div data-tone="ochre" className="bg-bg-surface text-ink-primary">
      <Opening
        ground="bg-print-pale text-stock-ink [--accent:var(--stock-ink)]"
        className="flex flex-col justify-between py-10"
      >
        <div className="flex items-baseline gap-x-8">
          <h1 className="heading-serif text-[2.5rem] leading-[3rem]">{title}</h1>
          <p className="text-lead">{summary[0]}</p>
        </div>
        <nav aria-label="Chủ đề">
          <ul className="flex flex-wrap items-baseline gap-x-[calc(2.5*var(--u))]">
            {groups.map((group) => (
              <li key={group.id}>
                <a
                  href={`#${group.id}`}
                  className="heading-serif m-reink text-print-coffee focus-visible:ring-stock-ink block rounded-[var(--r-sm)] text-[length:calc(5.25*var(--u))] leading-[calc(6.75*var(--u))] whitespace-nowrap [--m-ink:var(--print-brick)] focus-visible:ring-2 focus-visible:outline-none"
                >
                  {group.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </Opening>
      <ReadingStretch>
        <div className={cn(contentContainer, "grid grid-cols-12 gap-x-6 pt-16 pb-20")}>
          <aside className="col-span-3 pr-6">
            <PageToc
              items={groups.map(({ id, title: name }) => ({ id, title: name }))}
              label="Chủ đề"
            />
          </aside>
          <div className="col-span-9">
            {groups.map((group) => (
              <section
                key={group.id}
                id={group.id}
                aria-labelledby={`${group.id}-title`}
                className="mb-20 scroll-mt-[calc(var(--header-h)+1.5rem)] last:mb-0"
              >
                <h2
                  id={`${group.id}-title`}
                  className="heading-serif border-ink-primary border-b pb-5 text-[2.75rem] leading-[3.25rem]"
                >
                  {group.title}
                </h2>
                <dl>
                  {group.items.map((item) => (
                    <div
                      key={item.q}
                      className="border-border-default grid grid-cols-9 gap-x-6 border-b py-7"
                    >
                      <dt className="heading-serif-small col-span-4 pr-6">{item.q}</dt>
                      <dd className="col-span-5">
                        <p className="text-read text-pretty">
                          <RichText text={item.a} />
                        </p>
                        <p className="mt-3 text-[0.9375rem]">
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
        <UpdatedLine date={updated} className={cn(contentContainer, "pb-10")} />
      </ReadingStretch>
    </div>
  );
}
