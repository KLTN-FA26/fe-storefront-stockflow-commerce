import { onTone } from "@/constants/tones";
import { TERMS } from "@/content/pages/terms";
import { cn } from "@/lib/cn";

import { Buyer } from "../buyer";
import { contentContainer } from "../page-frame";
import { RichText } from "../rich-text";

import css from "./parties.module.css";

import type { Rich } from "@/content/types";
import type { ReactNode } from "react";

const { id, seller, buyer } = TERMS.parties;

/** Which of the two signs first, and how: under the line at the foot of its half, as on the last page of a contract. */
function Signing({ when, text }: { when: string; text: readonly Rich[] }) {
  return (
    <div className={css.signing}>
      <h3 className="heading-page text-chapter">{when}</h3>
      <div className="text-read mt-2 space-y-1.5 text-pretty">
        {text.map((line, index) => (
          <p key={line} className={index ? undefined : "text-sub"}>
            <RichText text={line} />
          </p>
        ))}
      </div>
    </div>
  );
}

/**
 * The two a contract binds, face to face as at its head and at its foot: the seller as registered (`registered`), the
 * buyer under the name the visitor has tried, on their own ink. Each half says what that side owes and when it signs.
 */
export function Parties({ registered }: { registered: ReactNode }) {
  return (
    <div
      id={id}
      data-head="paper"
      {...onTone("paper")}
      className="bg-bg-surface text-ink-primary scroll-mt-[var(--header-h)] overflow-clip"
    >
      <div className={cn(contentContainer, "page-screen", css.sides)}>
        <section id={seller.id} aria-labelledby={`${seller.id}-ten`} className={css.half}>
          <h2 id={`${seller.id}-ten`} className="text-section">
            {seller.title}
          </h2>
          {registered}
          <p className={cn("text-section text-pretty", css.duty)}>{seller.duty}</p>
          <Signing {...seller.signs} />
        </section>
        <section
          id={buyer.id}
          aria-labelledby={`${buyer.id}-ten`}
          {...onTone("tried")}
          className={cn("text-ink-primary", css.half, css.buyer)}
        >
          <div className="flex items-baseline gap-x-4">
            <h2 id={`${buyer.id}-ten`} className="text-section">
              {buyer.title}
            </h2>
            <p className="text-support">{buyer.sample}</p>
          </div>
          <div className={css.who}>
            <p className={css.name}>
              <Buyer
                anybody={buyer.anybody}
                size={3.1}
                room={36.5}
                unit="--s"
                className="uppercase"
              />
            </p>
            <p className="text-read mt-1">{buyer.who}</p>
          </div>
          <dl className={cn("text-support", css.data)}>
            {buyer.open.map((label) => (
              <div key={label}>
                <dt>{label}</dt>
                <dd>
                  <span className="sr-only">để trống</span>
                </dd>
              </div>
            ))}
          </dl>
          <p className={cn("text-section text-pretty", css.duty)}>{buyer.duty}</p>
          <Signing {...buyer.signs} />
        </section>
      </div>
    </div>
  );
}
