import { cn } from "@/lib/cn";

/**
 * A page of two halves from edge to edge: on the left the ink the visitor picked, on the right paper with a form
 * straight on it. The outer columns are what the window has beside the site's own column, so what stands on either half
 * begins and ends where the header does.
 */
export const splitGrid = cn(
  "[--u:calc((var(--page-w)-2*var(--page-x))/80)]",
  "lg:grid lg:grid-cols-[minmax(var(--page-x),1fr)_minmax(0,calc(45*var(--u)))_minmax(0,calc(35*var(--u)))_minmax(var(--page-x),1fr)]",
);

export const inkHalf = "lg:col-span-2 lg:grid lg:grid-cols-subgrid";
export const paperHalf = "lg:col-span-2 lg:grid lg:grid-cols-subgrid";

/** What stands on either half, in the site's column; below `lg` the halves lie one over the other. */
export const onInk = "px-4 sm:px-8 lg:col-start-2 lg:px-0";
export const onPaper = "px-4 sm:px-8 lg:col-start-1 lg:pr-0 lg:pl-[calc(4*var(--u))]";
