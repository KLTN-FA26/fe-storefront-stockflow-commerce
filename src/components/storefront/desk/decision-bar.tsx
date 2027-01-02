import { onTone } from "@/constants/tones";
import { cn } from "@/lib/cn";

import css from "./decision-bar.module.css";
import { deskColumn } from "./desk-page";

import type { DeskTone } from "@/constants/desk-pages";
import type { ReactNode } from "react";

/**
 * The answer a page asks the customer for, on the lower edge of the window for as long as the page is read: what it is
 * about at the left, the buttons at the right. The page then needs them nowhere else.
 */
export function DecisionBar({
  label,
  tone,
  children,
  actions,
}: {
  label: string;
  tone: DeskTone;
  children: ReactNode;
  actions: ReactNode;
}) {
  return (
    <div
      role="region"
      data-bottom-bar=""
      aria-label={label}
      {...onTone(tone)}
      className={cn(css.bar, "bg-bg-surface text-ink-primary z-40")}
    >
      <div
        className={cn(
          deskColumn,
          "flex flex-wrap items-center justify-between gap-x-8 gap-y-3 py-3.5",
        )}
      >
        <div className="min-w-0">{children}</div>
        <div className="flex flex-wrap gap-3">{actions}</div>
      </div>
    </div>
  );
}
