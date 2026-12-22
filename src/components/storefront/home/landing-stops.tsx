"use client";

import {
  isBack,
  markedStops,
  placeUnderHeader,
  roomUnderHeader,
  ScreenStops,
} from "@/components/storefront/screen-stops";

import { gate } from "./journey/gate";
import { NOTCH, PLACES, STOPS } from "./journey/reel";

import type { ScrollStops, Stop } from "@/components/storefront/scroll-stops";

/** The landing's screens: the journey's places, then the sections marked `data-stop`. */
function landingScreens(): Stop[] {
  const journey = document.querySelector<HTMLElement>("[data-journey]");
  if (!journey) return markedStops();
  const begins = Math.max(0, placeUnderHeader(journey));
  if (journey.dataset.live === "true")
    return [
      ...STOPS.map((stop, index) => {
        const at = begins + stop * NOTCH;
        return { from: at, to: at, takes: PLACES[index]!.takes };
      }),
      ...markedStops(),
    ];
  // Without the film its screens are stacked, and read like any page.
  return [{ from: 0, to: begins + journey.offsetHeight - roomUnderHeader() }, ...markedStops()];
}

/** Where the page was left, for a visitor who comes back to it by the browser's own button. */
let left = 0;
const rested = (y: number) => {
  left = y;
};
const reach = (way: number) => gate.reach?.(way) ?? null;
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

export function LandingStops() {
  return (
    <ScreenStops
      screens={landingScreens}
      begin={begin}
      rested={rested}
      reach={reach}
      dark="bg-[#0d0d0c]"
    />
  );
}
