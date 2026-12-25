import { useEffect } from "react";

import { bringIntoView } from "@/lib/bring-into-view";

/** The row of an installment a link was followed to: brought into the window, and given the focus so it is marked. */
export function useLinkedRow(id: string, linked: boolean) {
  useEffect(() => {
    if (!linked) return;
    const row = document.getElementById(id);
    bringIntoView(row, "center");
    row?.focus({ preventScroll: true });
  }, [id, linked]);
}

/** Its mark: a bar in the page's colour at the row's left edge, inside a `group/row` that takes the focus. */
export const linkedMark =
  "relative before:bg-accent before:absolute before:inset-y-0 before:-left-3 before:w-1 before:rounded-full before:opacity-0 before:transition-opacity group-focus/row:before:opacity-100 @[46rem]:before:-left-4";
