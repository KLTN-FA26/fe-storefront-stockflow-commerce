import { sitePageAt } from "@/constants/site-pages";

import { Answer } from "./faq/answer";
import { Wall } from "./faq/wall";
import { Opening, openingTitle } from "./opening";
import { PageEnding } from "./page-ending";
import { UpdatedLine } from "./page-frame";

import type { Tone } from "@/constants/tones";
import type { Faq } from "@/content/pages/faq";

/** The colour of the page a link leads to; those of the customer's account open on the visitor's own ink. */
const toneAt = (href: string): Tone => sitePageAt(href.split("#")[0] ?? null)?.tone ?? "tried";

/**
 * The FAQ in one window: all of its questions and, beside them, the answer to the one that is open. `opens` is the one
 * the page opens on: what somebody orders print for the first time wants to know most, and a figure.
 */
export function FaqPage({ faq, opens = "mau-in" }: { faq: Faq; opens?: string }) {
  return (
    <div data-ground="ochre" className="bg-bg-surface text-ink-primary">
      <Opening tone="pale" className="grid">
        <Wall
          first={opens}
          topics={faq.groups.map(({ id, title, items }) => ({
            id,
            title,
            items: items.map((item) => {
              const tone = toneAt(item.link.href);
              return { id: item.id, q: item.q, tone, answer: <Answer item={item} tone={tone} /> };
            }),
          }))}
        >
          <div className="flex flex-wrap items-baseline justify-between gap-x-6">
            <h1 className={openingTitle}>{faq.title}</h1>
            <UpdatedLine date={faq.updated} className="max-w-32 lg:text-right" />
          </div>
        </Wall>
      </Opening>
      <PageEnding from="faq" />
    </div>
  );
}
