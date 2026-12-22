"use client";

import { useEffect, useRef } from "react";

/**
 * The lamp over a photograph is turned up as the visitor gets to it, once. The picture stands there the whole time;
 * without a script, or with less motion asked for, it is simply lit.
 */
export function LampLit() {
  const dark = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const element = dark.current;
    if (!element || typeof IntersectionObserver === "undefined") return;
    const watch = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          element.dataset.lamp = "on";
          watch.disconnect();
        } else element.dataset.lamp = "off";
      },
      { threshold: 0.35 },
    );
    watch.observe(element);
    return () => watch.disconnect();
  }, []);
  return (
    <div
      ref={dark}
      aria-hidden="true"
      className="m-lamp-dark pointer-events-none absolute inset-0 [--m-dark:0.55]"
      data-lamp="none"
    />
  );
}
