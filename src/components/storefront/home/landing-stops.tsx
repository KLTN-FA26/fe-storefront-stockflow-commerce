"use client";

import { useEffect, useLayoutEffect, useRef } from "react";

import { gate } from "./journey/gate";
import { NOTCH, PLACES, STOPS } from "./journey/reel";
import { createScrollStops, type Stop } from "./scroll-stops";
import css from "./story.module.css";

/** Two stops nearer than this are one, the later: the page cannot be scrolled past its end. */
const APART = 48;

/** The page's whole screens: the journey's places, the sections marked `data-stop`, the page's end. */
function landingStops(): Stop[] {
  const page = document.documentElement;
  const header = headerHeight();
  const height = window.innerHeight - header;
  const end = page.scrollHeight - window.innerHeight;
  const top = (element: Element) => element.getBoundingClientRect().top + window.scrollY - header;
  const all: Stop[] = [];
  const journey = document.querySelector<HTMLElement>("[data-journey]");
  if (journey) {
    const begins = Math.max(0, top(journey));
    if (journey.dataset.live === "true")
      STOPS.forEach((stop, index) => {
        const at = begins + stop * NOTCH;
        all.push({ from: at, to: at, takes: PLACES[index]!.takes });
      });
    // Without the film its screens are stacked, and read like any page.
    else all.push({ from: 0, to: begins + journey.offsetHeight - height });
  }
  for (const section of document.querySelectorAll<HTMLElement>("[data-stop]")) {
    const from = top(section);
    all.push({ from, to: Math.max(from, from + section.offsetHeight - height) });
  }
  all.push({ from: end, to: end });
  return all
    .map((stop) => ({ ...stop, from: Math.min(end, stop.from), to: Math.min(end, stop.to) }))
    .filter((stop, index, those) => {
      const next = those[index + 1];
      return !next || next.from - stop.from >= APART;
    });
}

/** Where the page was left, for a visitor who comes back to it by the browser's own button. */
let left = 0;
let backAt = -Infinity;
if (typeof window !== "undefined")
  window.addEventListener("popstate", () => {
    backAt = performance.now();
  });

const headerHeight = () =>
  parseFloat(getComputedStyle(document.documentElement).getPropertyValue("--header-h")) || 0;

export function LandingStops() {
  const dark = useRef<HTMLDivElement>(null);
  // Another page opened from here starts at its top: the browser's smooth scrolling would still be on its way there.
  useLayoutEffect(
    () => () => {
      if (performance.now() - backAt > 1000) window.scrollTo({ top: 0, behavior: "instant" });
    },
    [],
  );
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    if (performance.now() - backAt < 5000 && left > 0)
      window.scrollTo({ top: left, behavior: "instant" });
    const stops = createScrollStops({
      stops: landingStops,
      focused: () => {
        const element = document.activeElement;
        if (!element || element === document.body || element.closest("[data-journey], header"))
          return null;
        return element.getBoundingClientRect().top + window.scrollY - headerHeight();
      },
      cover: (amount) => {
        if (dark.current) dark.current.style.opacity = String(amount);
      },
      rested: (y) => {
        left = y;
      },
      reach: (way) => gate.reach?.(way) ?? null,
    });
    gate.still = stops.still;
    // A link to a section of this page: there through the dark, not past everything between.
    const follow = (event: MouseEvent) => {
      const link = (event.target as Element).closest<HTMLAnchorElement>("a[href*='#']");
      if (!link || link.pathname !== window.location.pathname) return;
      if (event.button || event.ctrlKey || event.metaKey || event.shiftKey) return;
      const section = document.getElementById(decodeURIComponent(link.hash.slice(1)));
      if (!section) return;
      event.preventDefault();
      event.stopPropagation();
      window.history.pushState(null, "", link.hash);
      stops.jump(section.getBoundingClientRect().top + window.scrollY - headerHeight());
      // The next Tab goes on from there.
      section.tabIndex = -1;
      section.focus({ preventScroll: true });
    };
    document.addEventListener("click", follow, { capture: true });
    return () => {
      document.removeEventListener("click", follow, { capture: true });
      gate.still = null;
      stops.dispose();
    };
  }, []);
  return <div ref={dark} aria-hidden className={css.dark} />;
}
