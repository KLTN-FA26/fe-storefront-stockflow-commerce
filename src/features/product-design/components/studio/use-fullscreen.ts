"use client";

import { useEffect, useState, type RefObject } from "react";

/** Whether `target` fills the screen, and what puts it there or back ("Toàn màn hình", Esc). */
export function useFullscreen(target: RefObject<HTMLElement | null>): [boolean, () => void] {
  // Nothing else in the studio takes the whole screen: a view that comes up while something does is in it.
  const [on, setOn] = useState(
    () => typeof document !== "undefined" && Boolean(document.fullscreenElement),
  );

  useEffect(() => {
    const onChange = () => setOn(document.fullscreenElement === target.current);
    document.addEventListener("fullscreenchange", onChange);
    return () => document.removeEventListener("fullscreenchange", onChange);
  }, [target]);

  const toggle = () => {
    // A refused request (no permission, an iframe) leaves the view as it is: nothing to report.
    if (document.fullscreenElement) void document.exitFullscreen().catch(() => undefined);
    else void target.current?.requestFullscreen().catch(() => undefined);
  };
  return [on, toggle];
}
