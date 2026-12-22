"use client";

import { usePathname } from "next/navigation";
import { useLayoutEffect, useRef } from "react";

const CURVE = "cubic-bezier(0.22, 1, 0.36, 1)";
const CLEAR = "rgba(0, 0, 0, 0)";

/** The colour a public page opens on: its opening's own ground, or the page's where a picture covers that. */
function groundOf(page: Element | null): string | null {
  if (!page) return null;
  for (const element of [page.querySelector("header"), page]) {
    const colour = element ? getComputedStyle(element).backgroundColor : CLEAR;
    if (colour !== CLEAR) return colour;
  }
  return null;
}

/**
 * The way from one public page to the next: the colour just left lies over the new page for a moment and is drawn off
 * upwards, so the ground passes over instead of being cut. It never takes a click, waits for nothing and draws nothing
 * on a first visit or for a visitor who asked for less motion.
 */
export function GroundPassage() {
  const pathname = usePathname();
  const sheet = useRef<HTMLDivElement>(null);
  const left = useRef<string | null>(null);

  useLayoutEffect(() => {
    const before = left.current;
    const now = groundOf(document.querySelector("main [data-tone]"));
    left.current = now;
    const element = sheet.current;
    if (!element || !before || before === now) return;
    if (matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    element.style.backgroundColor = before;
    const passing = element.animate(
      [
        { transform: "none", visibility: "visible" },
        { transform: "translateY(-100%)", visibility: "visible" },
      ],
      { duration: 460, easing: CURVE },
    );
    return () => passing.cancel();
  }, [pathname]);

  return (
    <div
      aria-hidden="true"
      className="pointer-events-none fixed inset-x-0 top-[var(--header-h)] bottom-0 z-30 overflow-clip"
    >
      <div ref={sheet} className="invisible size-full" />
    </div>
  );
}
