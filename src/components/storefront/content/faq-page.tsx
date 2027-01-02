import { Answer } from "./faq/answer";
import { Wall } from "./faq/wall";
import { Opening, openingTitle } from "./opening";
import { PageEnding } from "./page-ending";
import { UpdatedLine } from "./page-frame";

import type { Faq } from "@/content/pages/faq";

/** The open answer stands on the ink the visitor picked. */
const TONE = "tried";

/**
 * The FAQ in one window: all of its questions and, beside them, the answer to the one that is open. `opens` is the one
 * the page opens on: what somebody orders print for the first time wants to know most, and a figure.
 */
export function FaqPage({ faq, opens = "mau-in" }: { faq: Faq; opens?: string }) {
  return (
    <div data-ground="ochre" className="bg-bg-surface text-ink-primary">
      <Opening className="grid">
        <Wall
          first={opens}
          topics={faq.groups.map(({ id, title, items }) => ({
            id,
            title,
            items: items.map((item) => {
              return {
                id: item.id,
                q: item.q,
                tone: TONE,
                answer: <Answer item={item} tone={TONE} />,
              };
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
