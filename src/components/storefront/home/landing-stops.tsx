"use client";

import { useEffect } from "react";

import { NOTCH, STOPS } from "./journey/reel";
import { createScrollStops, type Stop } from "./scroll-stops";

/** Two stops nearer than this are one, the later: the page cannot be scrolled past its end. */
const APART = 48;

/** The page's whole screens: the journey's places, the sections marked `data-stop`, the page's end. */
function landingStops(): Stop[] {
  const page = document.documentElement;
  const header = parseFloat(getComputedStyle(page).getPropertyValue("--header-h")) || 0;
  const height = window.innerHeight - header;
  const end = page.scrollHeight - window.innerHeight;
  const top = (element: Element) => element.getBoundingClientRect().top + window.scrollY - header;
  const all: Stop[] = [];
  const journey = document.querySelector<HTMLElement>("[data-journey]");
  if (journey) {
    const begins = Math.max(0, top(journey));
    if (journey.dataset.live === "true")
      all.push(
        ...STOPS.map((stop) => begins + stop * NOTCH).map((at) => ({
          from: at,
          to: at,
          slow: true,
        })),
      );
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

export function LandingStops() {
  useEffect(() => {
    if (window.matchMedia("(prefers-reduced-motion: reduce)").matches) return;
    const stops = createScrollStops({
      stops: landingStops,
      focused: () => {
        const element = document.activeElement;
        if (!element || element === document.body || element.closest("[data-journey], header"))
          return null;
        const header = parseFloat(
          getComputedStyle(document.documentElement).getPropertyValue("--header-h"),
        );
        return element.getBoundingClientRect().top + window.scrollY - (header || 0);
      },
    });
    return () => stops.dispose();
  }, []);
  return null;
}
