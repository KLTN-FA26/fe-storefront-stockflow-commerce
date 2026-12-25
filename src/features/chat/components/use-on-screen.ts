import { useEffect, useState } from "react";

/** Most of it can be read: nearly the whole, or, of one taller than the window, half a window of it. */
const inSight = ({ intersectionRatio, intersectionRect, rootBounds }: IntersectionObserverEntry) =>
  intersectionRatio >= 0.8 ||
  (rootBounds !== null && intersectionRect.height >= rootBounds.height * 0.5);

/**
 * Whether the element with this id is in sight now, or, where it has one, the `part` of it that matters; false while it
 * is not in the page. It comes and goes with what others draw (older messages, a filter), so it is looked up again on
 * every render.
 */
export function useOnScreen(id: string | null, part?: string): boolean {
  const [seen, setSeen] = useState<string | null>(null);
  useEffect(() => {
    const whole = id ? document.getElementById(id) : null;
    if (!whole || typeof IntersectionObserver === "undefined") return;
    const watcher = new IntersectionObserver(
      // A string, so that the same answer is the same state and does not draw the page again.
      ([entry]) => setSeen(entry && inSight(entry) ? id : null),
      { threshold: [0.2, 0.4, 0.6, 0.8, 1] },
    );
    watcher.observe((part && whole.querySelector(part)) || whole);
    return () => watcher.disconnect();
  });
  return id !== null && seen === id;
}
