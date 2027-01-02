import { DeskBack, DeskCover, DeskTitle, deskColumn } from "./desk-page";

import type { ReactNode } from "react";

/** The page of one order, quote or return that has none to show: its cover and the way back to the list stay. */
export function NoPaperPage({
  back,
  title,
  children,
}: {
  back: { href: string; label: string };
  title: string;
  /** What is the matter, and what can be done: a `PageNotice`. */
  children: ReactNode;
}) {
  return (
    <div data-full="">
      <DeskCover>
        <DeskBack href={back.href}>{back.label}</DeskBack>
        <DeskTitle className="mt-1">{title}</DeskTitle>
      </DeskCover>
      <div className={`${deskColumn} pt-7 pb-20`}>{children}</div>
    </div>
  );
}
