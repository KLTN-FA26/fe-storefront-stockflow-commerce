"use client";

import {
  isBack,
  placeUnderHeader,
  roomUnderHeader,
  ScreenStops,
} from "@/components/storefront/screen-stops";

import { gate } from "./journey/gate";
import { JOURNEY_SPAN, NOTCH, restAt, STOPS } from "./journey/reel";

import type { Glide, ScrollStops, Stop } from "@/components/storefront/scroll-stops";

/**
 * The most the page goes, in pixels a second: through the film so that a scene takes about a second however hard the
 * wheel is thrown, and below it, with the way in which it comes up to that.
 */
const FILM = 480;
const PAGE = 1250;
const UP_TO = 700;

/** The film on the page, in pixels from its top; null where it does not run and its screens are stacked. */
function film() {
  const journey = document.querySelector<HTMLElement>("[data-journey]");
  if (journey?.dataset.live !== "true") return null;
  const from = placeUnderHeader(journey);
  return { from, to: from + JOURNEY_SPAN * NOTCH };
}

/** The landing has no stops: it follows the hand all the way, and only its film sets a pace. */
const glide: Glide = {
  most(y) {
    const past = Math.min(1, Math.max(0, (y - (film()?.to ?? -UP_TO)) / UP_TO));
    return FILM + (PAGE - FILM) * past * past * (3 - 2 * past);
  },
  lands(to, from, way) {
    const reel = film();
    if (!reel || to > reel.to) return to;
    return reel.from + restAt((to - reel.from) / NOTCH, (from - reel.from) / NOTCH, way) * NOTCH;
  },
  turn(y, way) {
    const reel = film();
    const places = reel ? STOPS.map((stop) => reel.from + stop * NOTCH) : [];
    const next =
      way > 0 ? places.find((place) => place > y + 1) : places.findLast((place) => place < y - 1);
    return reel && next !== undefined && y < reel.to + 1
      ? next
      : y + way * roomUnderHeader() * 0.85;
  },
  reach: (way) => gate.reach?.(way) ?? null,
};
const none = (): Stop[] => [];

/** Where the page was left, for a visitor who comes back to it by the browser's own button. */
let left = 0;
const rested = (y: number) => {
  left = y;
};
const placed = (y: number | null) => {
  gate.at = y;
};
const begin = (stops: ScrollStops) => {
  // The browser put it back before the journey had its height.
  if (isBack() && left > 0) {
    window.scrollTo({ top: left, behavior: "instant" });
    stops.still();
  }
  gate.still = stops.still;
  return () => {
    gate.still = null;
  };
};

export function LandingGlide() {
  return (
    <ScreenStops
      screens={none}
      begin={begin}
      rested={rested}
      placed={placed}
      glide={glide}
      dark="bg-[#0d0d0c]"
    />
  );
}
