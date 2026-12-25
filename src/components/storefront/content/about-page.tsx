import { ABOUT } from "@/content/pages/about";
import { cn } from "@/lib/cn";

import { InkPatches } from "./about/ink-patches";
import { PressSheet } from "./about/press-sheet";
import css from "./about/press.module.css";
import { Statements } from "./about/statements";
import { Opening, openingTitle } from "./opening";
import { PageEnding } from "./page-ending";
import { Unbroken } from "./unbroken";

import type { ReactNode } from "react";

/**
 * The about page is a sheet of paper cups in the visitor's print, larger than the window. In its bare margin, where a
 * printer signs, the company says what it is; `imprint` is its registered data. Under it, on the same ink, the three
 * things a customer should know of it.
 */
export function AboutPage({ imprint }: { imprint: ReactNode }) {
  const { title, summary } = ABOUT;
  return (
    <div data-ground="slate" className={cn(css.press, "bg-bg-surface text-ink-primary")}>
      <Opening
        tone="paper"
        className="flex"
        behind={
          <PressSheet className="absolute top-5 right-0 bottom-0 left-[calc(50%-var(--page-w)/2+var(--page-x)+(var(--page-w)-2*var(--page-x))*0.385)] [--piece:28svh]" />
        }
      >
        <div className="flex w-[calc(28.5*var(--u))] flex-col justify-between gap-y-6 pt-8 pb-10">
          <div>
            <h1 className={openingTitle}>{title}</h1>
            <p id="lam-gi" className="text-section mt-5 font-medium">
              <Unbroken text={summary} />
            </p>
          </div>
          <InkPatches />
          <div id="phap-nhan" className="scroll-mt-[calc(var(--header-h)+2rem)]">
            {imprint}
          </div>
        </div>
      </Opening>
      <Statements />
      <PageEnding from="about" />
    </div>
  );
}
