import { DeskBack, DeskCover, DeskTitle, deskColumn } from "./desk-page";

import type { DeskTone } from "@/constants/desk-pages";
import type { ReactNode } from "react";

/** The page of one order, quote or return that has none to show: its cover and the way back to the list stay. */
export function NoPaperPage({
  tone = "moss",
  back,
  title,
  children,
}: {
  tone?: DeskTone;
  back: { href: string; label: string };
  title: string;
  /** What is the matter, and what can be done: a `PageNotice`. */
  children: ReactNode;
}) {
  return (
    <div data-full="">
      <DeskCover tone={tone}>
        <DeskBack href={back.href}>{back.label}</DeskBack>
        <DeskTitle className="mt-1">{title}</DeskTitle>
      </DeskCover>
      <div className={`${deskColumn} pt-7 pb-20`}>{children}</div>
    </div>
  );
}
