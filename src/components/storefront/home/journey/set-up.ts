import { isBack } from "@/components/storefront/screen-stops";

import { type BandStage, createBandStage } from "./band-stage";
import { cardRests } from "./card";
import { type Direction, directJourney } from "./direct";
import { openFilm } from "./film";
import { gate, ready } from "./gate";
import { soon } from "./idle";
import { JOURNEY_SPAN } from "./reel";

const REDUCED_MOTION = "(prefers-reduced-motion: reduce)";
/** What a visitor who wants to go on does first. */
const HANDS = ["wheel", "keydown", "pointerdown", "touchstart", "scroll"] as const;
/** The film is set up after this long even if its cup has not come, in milliseconds. */
const PATIENCE = 2500;

export interface Running {
  band: BandStage;
  direction: Direction;
}

/**
 * Sets the film up behind the opening screen: once the cup is seen there, or as soon as a hand wants to go on, and in
 * pieces, with the page free between them. Until then the page is laid out for it but does not glide, and the first
 * turns of the wheel are kept (opening.ts). Where there is to be no film the screens are stacked, each complete.
 */
export function setUpFilm(
  host: HTMLElement,
  {
    cup,
    sheet,
    ink,
    runs,
  }: {
    cup: HTMLElement;
    sheet: HTMLCanvasElement;
    ink: () => string;
    /** Told when the film is there, and when there is none, or none any more (null). */
    runs: (film: Running | null) => void;
  },
) {
  let going = false;
  let ended = false;
  let takeDown: (() => void) | null = null;
  let late = 0;

  const stacked = () => {
    host.dataset.live = "false";
    delete host.dataset.opening;
    runs(null);
    ready.set(true);
  };
  const begin = async () => {
    await cardRests();
    if (ended) return;
    const film = openFilm(host.querySelector<HTMLCanvasElement>("[data-film-canvas]")!);
    if (!film) return stacked();
    await soon();
    if (ended) return film.dispose();
    const band = createBandStage({
      stage: host.firstElementChild as HTMLElement,
      cup,
      canvas: sheet,
    });
    const direction = directJourney(host, {
      film,
      band,
      ink,
      failed: () => {
        takeDown?.();
        stacked();
      },
    });
    takeDown = () => {
      takeDown = null;
      direction.dispose();
      band.dispose();
    };
    runs({ band, direction });
    ready.set(true);
  };
  const go = () => {
    if (going) return;
    going = true;
    unheard();
    void begin();
  };
  const unheard = () => {
    window.clearTimeout(late);
    for (const hand of HANDS) window.removeEventListener(hand, go);
  };

  if (window.matchMedia(REDUCED_MOTION).matches) {
    going = true;
    stacked();
  } else {
    // As served the page is laid out for the film already; reached by a link it is now.
    if (host.dataset.live !== "true") {
      host.style.setProperty("--view-w", `${document.documentElement.clientWidth}px`);
      host.style.setProperty("--span", String(JOURNEY_SPAN));
      host.dataset.opening = isBack() && gate.left > 0 ? "further" : "";
      host.dataset.live = "true";
    }
    if (host.dataset.opening === "further" || window.scrollY > 0) go();
    else {
      for (const hand of HANDS) window.addEventListener(hand, go, { passive: true });
      late = window.setTimeout(go, PATIENCE);
    }
  }

  return {
    /** The cup has been drawn on the opening screen: from the frame after the next it is seen there. */
    shown() {
      if (!going) window.requestAnimationFrame(() => window.requestAnimationFrame(go));
    },
    end() {
      ended = true;
      going = true;
      unheard();
      takeDown?.();
      ready.set(false);
    },
  };
}
