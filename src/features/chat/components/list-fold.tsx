"use client";

import { ChevronDown } from "lucide-react";
import { useId, useState } from "react";

import { cn } from "@/lib/cn";

import { UnreadCount } from "./talk-row";

import type { ReactNode } from "react";

/**
 * What the customer seldom looks for, folded at the end of the list, with what waits unread inside it. `shown`: it holds
 * what is on screen beside it, or nothing else is left to show, and opens by itself; it is only ever closed by hand.
 */
export function ListFold({
  title,
  unread = 0,
  shown = false,
  children,
}: {
  title: string;
  unread?: number;
  shown?: boolean;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(shown);
  const [wasShown, setWasShown] = useState(shown);
  if (shown !== wasShown) {
    setWasShown(shown);
    if (shown) setOpen(true);
  }
  const panel = useId();
  return (
    <div>
      <button
        type="button"
        aria-expanded={open}
        aria-controls={panel}
        onClick={() => setOpen((unfolded) => !unfolded)}
        className="text-note text-ink-secondary hover:text-ink-primary flex min-h-12 w-full items-center gap-2 pr-5 pl-6 text-left font-medium transition-colors focus-visible:-outline-offset-2"
      >
        <span className="flex-1">{title}</span>
        {open ? null : <UnreadCount count={unread} />}
        <ChevronDown
          aria-hidden="true"
          className={cn(
            "size-4 transition-transform motion-reduce:transition-none",
            open && "rotate-180",
          )}
        />
      </button>
      <div id={panel} hidden={!open}>
        {open ? children : null}
      </div>
    </div>
  );
}
