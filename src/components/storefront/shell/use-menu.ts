"use client";

import { type FocusEvent, useEffect, useId, useRef, useState } from "react";

import { usePagePath } from "@/hooks/use-page-path";

/**
 * What every header entry that opens something has in common: a plain disclosure, a button, then what it opens in reading
 * order. Escape, a press or the focus elsewhere, and a new page close it.
 */
export function useMenu() {
  const pathname = usePagePath();
  // Kept with the page it was opened on, so a new page finds it closed.
  const [openOn, setOpenOn] = useState<string | null>(null);
  const open = openOn !== null && openOn === pathname;
  const entry = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);
  const id = useId();

  useEffect(() => {
    if (!open) return;
    const press = (event: PointerEvent) => {
      if (!entry.current?.contains(event.target as Node)) setOpenOn(null);
    };
    const escape = (event: KeyboardEvent) => {
      if (event.key !== "Escape") return;
      if (entry.current?.contains(document.activeElement)) button.current?.focus();
      setOpenOn(null);
    };
    document.addEventListener("pointerdown", press);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", press);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);

  return {
    open,
    pathname,
    close: () => setOpenOn(null),
    entry: {
      ref: entry,
      onBlur: (event: FocusEvent<HTMLElement>) => {
        if (event.relatedTarget && !event.currentTarget.contains(event.relatedTarget))
          setOpenOn(null);
      },
    },
    button: {
      ref: button,
      type: "button" as const,
      "aria-expanded": open,
      "aria-controls": id,
      onClick: () => setOpenOn(open ? null : pathname),
    },
    panel: { id, hidden: !open },
  };
}
