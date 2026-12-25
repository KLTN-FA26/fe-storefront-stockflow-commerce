/** Moves the page to an element, at once for those who asked for less motion. */
export function bringIntoView(element: HTMLElement | null, block: ScrollLogicalPosition = "start") {
  const still = window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;
  element?.scrollIntoView?.({ behavior: still ? "auto" : "smooth", block });
}
