import { cn } from "@/lib/cn";
import { FAQ } from "@/content/pages/faq";

import { Opening } from "./opening";
import { contentContainer, ReadingStretch, ClosingLinks } from "./page-frame";
import { PageToc } from "./page-toc";
import { ContentLink, RichText } from "./rich-text";
import { Unbroken, withUnits } from "./unbroken";

/**
 * The FAQ: its topics are the opening, set as large as the window and each a way in. Below, every answer stands open
 * beside its question, so a reader finds a word with the eye or with the browser's own search.
 */
export function FaqPage() {
  const { title, summary, groups, updated } = FAQ;
  return (
    <div data-ground="ochre" className="bg-bg-surface text-ink-primary">
      <Opening
        ground="bg-print-pale text-stock-ink [--accent:var(--stock-ink)]"
        className="flex flex-col justify-between py-10"
      >
        <div className="flex items-baseline gap-x-8">
          <h1 className="heading-page text-page-title">{title}</h1>
          <p className="text-lead">{summary[0]}</p>
        </div>
        <nav aria-label="Chủ đề">
          <ul className="flex flex-wrap items-baseline gap-x-[calc(2.5*var(--u))]">
            {groups.map((group) => (
              <li key={group.id}>
                <a
                  href={`#${group.id}`}
                  className="heading-page m-reink text-print-coffee focus-visible:ring-stock-ink block rounded-[var(--r-sm)] text-[length:calc(4.3*var(--u))] leading-[calc(5.53*var(--u))] whitespace-nowrap [--m-ink:var(--print-brick)] focus-visible:ring-2 focus-visible:outline-none"
                >
                  {group.title}
                </a>
              </li>
            ))}
          </ul>
        </nav>
      </Opening>
      <ReadingStretch>
        <div className="overflow-x-clip">
          <div className={cn(contentContainer, "grid grid-cols-12 gap-x-6 pt-16 pb-20")}>
            <aside className="relative z-10 col-span-3 pr-6">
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
                  data-band={group.ground ? "" : undefined}
                  className={cn(
                    "text-ink-primary relative mb-16 last:mb-0",
                    group.ground
                      ? "before:bg-bg-surface scroll-mt-[var(--header-h)] py-16 before:absolute before:-inset-x-[100vw] before:inset-y-0"
                      : "scroll-mt-[calc(var(--header-h)+1.5rem)]",
                  )}
                >
                  <h2
                    id={`${group.id}-title`}
                    className="heading-page border-ink-primary text-chapter relative border-b-2 pb-4"
                  >
                    {group.title}
                  </h2>
                  <dl className="relative">
                    {group.items.map((item) => (
                      <div
                        key={item.q}
                        className="border-border-default grid grid-cols-9 gap-x-6 border-b py-7 last:border-b-0"
                      >
                        <dt className="heading-page-small text-accent col-span-4 pr-6">{item.q}</dt>
                        <dd className="col-span-5">
                          {item.figure ? (
                            <p className="heading-page text-chapter mb-1 tabular-nums">
                              {item.figure}
                            </p>
                          ) : null}
                          <p className="heading-page-small">
                            <Unbroken text={withUnits(item.point)} />
                          </p>
                          <p className="text-read mt-2 text-pretty">
                            {item.a ? (
                              <>
                                <RichText text={item.a} />{" "}
                              </>
                            ) : null}
                            <span className="whitespace-nowrap">
                              <ContentLink href={item.link.href}>{item.link.label}</ContentLink>
                            </span>
                          </p>
                        </dd>
                      </div>
                    ))}
                  </dl>
                </section>
              ))}
            </div>
          </div>
        </div>
      </ReadingStretch>
      <ClosingLinks links={FAQ.related} updated={updated} />
    </div>
  );
}
