import { CoverGoods, type Goods } from "./cover-goods";
import { DeskBack, DeskCover, DeskTitle } from "./desk-page";

import type { ReactNode } from "react";

/**
 * The cover of a deal, a quote or the order that came of it: its goods by the name the customer gave them, large beside
 * them, and in one sentence where it stands. What one looks it up by is small print under the name.
 */
export function DealCover({
  back,
  goods,
  title,
  about,
  state,
  says,
  children,
}: {
  back: { href: string; label: string };
  goods: readonly Goods[];
  title: ReactNode;
  about: ReactNode;
  state: string;
  says?: ReactNode;
  /** The buttons: the next step as the one solid one, then what else can be done. */
  children: ReactNode;
}) {
  return (
    <DeskCover tone="moss" aside={goods.length > 0 ? <CoverGoods goods={goods} /> : undefined}>
      <div className="flex min-h-[20rem] flex-col lg:min-h-[23rem] lg:w-[52%] lg:pr-8">
        <DeskBack href={back.href}>{back.label}</DeskBack>
        <DeskTitle className="mt-1 break-words">{title}</DeskTitle>
        <div className="text-note text-ink-secondary mt-2 flex flex-wrap items-center gap-x-1.5 tabular-nums">
          {about}
        </div>
        <div className="mt-auto pt-6">
          <h2 className="text-section font-semibold">{state}</h2>
          {says ? <p className="text-read mt-1 max-w-[36em] text-pretty">{says}</p> : null}
        </div>
        <div className="mt-6 flex flex-wrap items-center gap-3">{children}</div>
      </div>
    </DeskCover>
  );
}
