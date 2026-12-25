"use client";

import { ChevronDown } from "lucide-react";
import { useId } from "react";

import { cn } from "@/lib/cn";
import { formatNumber } from "@/lib/format/number";

import type { ReactNode } from "react";

/** A part of the page looked up now and then, folded under its heading: never in the way of what is to pay. */
export function Fold({
  id,
  title,
  count,
  open,
  onOpenChange,
  children,
}: {
  /** Where an address leads to it. */
  id?: string | undefined;
  title: string;
  /** How many it holds; not said while that is not known. */
  count?: number | undefined;
  open: boolean;
  onOpenChange: (open: boolean) => void;
  children: ReactNode;
}) {
  const panelId = useId();
  return (
    <section
      id={id}
      className="border-border-default scroll-mt-[calc(var(--header-h)+1.5rem)] border-t"
    >
      <h2 className="text-sub font-semibold">
        <button
          type="button"
          aria-expanded={open}
          aria-controls={panelId}
          onClick={() => onOpenChange(!open)}
          className="flex min-h-16 w-full cursor-pointer items-center gap-3 text-left"
        >
          {title}
          {count === undefined ? null : ` (${formatNumber(count)})`}
          <ChevronDown
            aria-hidden="true"
            className={cn(
              "size-5 shrink-0 transition-transform motion-reduce:transition-none",
              open && "rotate-180",
            )}
          />
        </button>
      </h2>
      {open ? (
        <div id={panelId} className="@container pb-6">
          {children}
        </div>
      ) : null}
    </section>
  );
}
