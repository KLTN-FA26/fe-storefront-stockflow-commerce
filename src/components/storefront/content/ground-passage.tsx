"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";

const CLEAR = "rgba(0, 0, 0, 0)";

/**
 * The way from one public page to the next: the new page stands there at once, and its ground comes over from the
 * colour of the page just left instead of being cut to. Nothing moves, waits or covers anything.
 */
export function GroundPassage() {
  const pathname = usePathname();
  const left = useRef<string | null>(null);

  useLayoutEffect(() => {
    const before = left.current;
    const opening = document.querySelector<HTMLElement>("main [data-ground] > header");
    const now = opening ? getComputedStyle(opening).backgroundColor : null;
    left.current = now;
    if (!opening || !before || !now || before === now || [before, now].includes(CLEAR)) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const passing = opening.animate([{ backgroundColor: before }, { backgroundColor: now }], {
      duration: 420,
      easing: "ease-out",
    });
    return () => passing.cancel();
  }, [pathname]);
  return null;
}
