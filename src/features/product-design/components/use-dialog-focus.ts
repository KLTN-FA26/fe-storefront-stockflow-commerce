"use client";

import { useRef } from "react";

/** What was pressed to open the dialog; for the item of a menu, which is gone by the time it closes, the menu's button. */
function openerOf(active: Element | null): HTMLElement | null {
  const menu = active?.closest('[role="menu"]');
  const opener = menu
    ? document.getElementById(menu.getAttribute("aria-labelledby") ?? "")
    : active;
  return opener instanceof HTMLElement && opener !== document.body ? opener : null;
}

/**
 * The keyboard's way into a dialog opened by state, and back to what opened it: Radix gives the focus back to its own
 * `DialogTrigger` only, and left it at the top of the page here.
 *
 * `waiting`: what the dialog offers is still being read when it opens. The focus then goes to the dialog itself, which has
 * its title and purpose read out, and one Tab leads to the first choice; the first button there is would be the way out.
 */
export function useDialogFocus({ waiting = false }: { waiting?: boolean } = {}) {
  const opener = useRef<HTMLElement | null>(null);
  return {
    onOpenAutoFocus: (event: Event) => {
      opener.current = openerOf(document.activeElement);
      if (!waiting) return;
      event.preventDefault();
      if (!(event.currentTarget instanceof HTMLElement)) return;
      // All of it known at once: the one field to fill in, when the form names one.
      const first = event.currentTarget.querySelector<HTMLElement>("[data-first-field]");
      (first ?? event.currentTarget).focus();
    },
    onCloseAutoFocus: (event: Event) => {
      if (!opener.current?.isConnected) return;
      event.preventDefault();
      opener.current.focus();
    },
  };
}
