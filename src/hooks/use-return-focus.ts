"use client";

import { useRef } from "react";

/**
 * Focus back on what opened a dialog driven by state: Radix gives it back to its own `DialogTrigger`
 * only, so a dialog opened by a plain button left focus on the page body when it closed.
 */
export function useReturnFocus() {
  const opener = useRef<HTMLElement | null>(null);
  return {
    onOpenAutoFocus: () => {
      const active = document.activeElement;
      opener.current = active instanceof HTMLElement && active !== document.body ? active : null;
    },
    onCloseAutoFocus: (event: Event) => {
      const element = opener.current;
      if (!element?.isConnected) return;
      event.preventDefault();
      element.focus();
    },
  };
}
