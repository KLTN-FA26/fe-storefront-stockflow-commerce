import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";

import { surface } from "../../content/product-gl/surface";
import { LANDING_ASSETS } from "../data/landing-assets";
import { shelf } from "../shelf";
import type { BandStage } from "./band-stage";
import { allRests } from "./card";
import { rehearseCup } from "./cup-rehearsal";
import type { Film } from "./film";
import { gate } from "./gate";
import { CREEP, layoutFor } from "./layout";
import { lensFor } from "./papers";
import { partsOf } from "./parts";
import { createPlayer, type Moment } from "./player";
import { dockSeen, mountProjection, onWall, overYard } from "./projection";
import { mountRail } from "./rail";
import {
  during,
  eased,
  FILM_LENGTH,
  INK_FULL,
  JOURNEY_SPAN,
  NOTCH,
  type Place,
  placeAt,
  PLACES,
  speedAt,
  STOPS,
  TOLD,
  WHITE,
  wordsOf,
} from "./reel";
import { share, writeScript } from "./script";
import { mountTravel, type Travel } from "./travel";
import { mountTruck } from "./truck-stage";

/** What the desk's own picture takes to take over from the identical frame the way there ends on, in seconds. */
const HANDED = 0.1;

export interface Direction {
  setInk(ink: string): void;
  print(ink: string, name: string): void;
  dispose(): void;
}

/**
 * Directs the journey: one timeline in seconds of film (script.ts) holds what every place does, and the player
 * (player.ts) sets it to where the scroll is.
 */
export function directJourney(
  host: HTMLElement,
  {
    film,
    band,
    ink,
    failed,
  }: {
    film: Film;
    band: BandStage;
    ink: () => string;
    /** The film cannot be shown after all: the page goes back to its stacked screens. */
    failed: () => void;
  },
): Direction {
  const parts = partsOf(host);
  const { stage, hero, desk, deskTop, deskWords, caption, paper, paperTop } = parts;
  const { cupLayer, sheet, screen, goods, veil, optics } = parts;

  let gone = false;
  let headerHeight = 0;
  let rem = 16;
  /** How far under the design desk the desk of the papers waits, in pixels. */
  let below = 0;
  /** The place the camera has come to; a name on the rail counts as having come there. */
  let reached = 0;
  const player = createPlayer({
    scrolled: () =>
      ((gate.at ?? window.scrollY) -
        window.scrollY -
        host.getBoundingClientRect().top +
        headerHeight) /
      NOTCH,
    led: () => gate.at !== null,
    // The opening screen has stood there from the first moment: the film sets out from it, however far the page is.
    opened: host.dataset.opening === "",
    seen: () => {
      const box = host.getBoundingClientRect();
      return box.bottom > headerHeight && box.top < window.innerHeight;
    },
    loaded: (place, waited) =>
      projection.loaded(place, waited) &&
      (place < placeAt("shelf").index || shelf.stands()) &&
      (PLACES[place]!.id !== "dock" || truck.stands()),
    show: (moment) => show(moment),
  });
  const truck = mountTruck(parts, { ink, calm: player.calm, came: () => (last = -1) });
  const projection = mountProjection({
    film,
    canvas: parts.film,
    stage,
    calm: player.calm,
    rem: () => rem,
    failed: () => !gone && failed(),
  });

  const begins = () => host.getBoundingClientRect().top + window.scrollY - headerHeight;
  const measure = () => {
    // All of it is read before any of it is written: for each answer in between the page would be laid out again.
    const { clientWidth: width, clientHeight: height } = stage;
    const wide = document.documentElement.clientWidth;
    headerHeight = parseFloat(getComputedStyle(host).getPropertyValue("--header-h")) || 0;
    rem = parseFloat(getComputedStyle(document.documentElement).fontSize) || 16;
    const { sheet: flat } = layoutFor(width, height, rem);
    const lens = lensFor(width, height, window.devicePixelRatio || 1);
    below = lens.below;
    host.style.setProperty("--view-w", `${wide}px`);
    stage.style.setProperty("--sheet-x", `${((flat.left + flat.right) / 2).toFixed(1)}px`);
    stage.style.setProperty("--sheet-y", `${flat.bottom.toFixed(1)}px`);
    paper.style.setProperty("--near", lens.near.toFixed(4));
    paper.style.setProperty("--fine", lens.fine.toFixed(3));
  };
  measure();
  host.style.setProperty("--ink-full", `${INK_FULL * NOTCH}px`);
  delete host.dataset.opening;

  // ---- the first leg: along the counter to the design desk
  /** How fast the film goes, in seconds of it a second. */
  let speed = 0;
  let travel: Travel | null = null;
  const drawTravel = () => {
    const p = moves.leg;
    const seen = travel && p > 0 && p < 1 ? "visible" : "hidden";
    if (optics.style.visibility !== seen) optics.style.visibility = seen;
    if (!travel || p <= 0 || p >= 1) return;
    travel.draw({ way: eased(p), shutter: (speedAt(p) / 1.9) * (1 / 40) * Math.min(1, speed) });
  };
  void mountTravel(optics, LANDING_ASSETS.P0.src, LANDING_ASSETS.P1.src, {
    gone: () => gone,
    calm: player.calm,
    // The desk's own picture then comes over the counter's.
    lost: () => {
      travel = null;
      last = -1;
    },
  }).then(async (made) => {
    if (gone) return made?.dispose();
    travel = made;
    // What the products are drawn on (showcase/printing.ts) is made while the page rests: first asked for in the middle
    // of a move, it would hold that move up.
    const rests = () => allRests(player.calm, () => gone);
    if (!(await rests())) return;
    if (optics.style.visibility === "hidden") travel?.rehearse();
    void surface("WET");
    void rehearseCup(ink(), rests);
  });

  const { timeline, moves, context } = writeScript(parts, band);

  /** When each layer is on the screen, in seconds of film; everything else is not painted at all. */
  const design = placeAt("design");
  const quote = placeAt("quote");
  const print = placeAt("print");
  const price = placeAt("price");
  const on: readonly (readonly [HTMLElement | null, number, number])[] = [
    [hero, -1, design.there + 0.02],
    [desk, share("design", wordsOf("design").come)[0], quote.there],
    [cupLayer, -1, quote.there],
    [sheet, -1, quote.there],
    [paper, quote.leaves, print.from + print.way * WHITE.to],
    [screen, print.leaves, FILM_LENGTH + 1],
    [parts.print, print.leaves, placeAt("warehouse").there],
    [parts.warehouse, placeAt("warehouse").leaves, placeAt("dock").there],
    [parts.dock, placeAt("dock").leaves, placeAt("shelf").there],
    [goods, share("shelf", wordsOf("shelf").go)[0], FILM_LENGTH + 1],
  ];
  /*
   * A scene that is not on the screen is still a part of the page: its words stay in the reading order (the timeline
   * keeps them at no opacity), out of the pointer's way. Of the products only their heading: the rest is a set of
   * controls, which come with their picture.
   */
  const read: readonly (readonly [HTMLElement, readonly HTMLElement[]])[] = [
    [hero, parts.all("[data-body]", hero)],
    ...[desk, paper, parts.print, parts.warehouse, parts.dock].map(
      (scene) => [scene, parts.all("[data-copy]", scene)] as const,
    ),
    [goods, parts.all("h2", goods)],
  ];
  for (const [, words] of read) for (const each of words) each.style.visibility = "visible";

  /** How much closer the camera has crept to what stands at a place; the film's own rooms do it themselves. */
  const creep = (leans: readonly number[], id: Place["id"]) => CREEP * leans[placeAt(id).index]!;
  /**
   * The desk, the truck and the ground of the products are large pictures, and painting them for the first time takes the
   * browser longer than a frame: they are laid ready, unseen, as soon as nothing moves, not when the camera gets there.
   */
  let laid = false;
  let last = -1;
  let crept = "";
  let shade = "";
  const show = ({ now, rate, leans, veil: dark, hold, cut }: Moment) => {
    speed = cut ? 0 : Math.abs(rate);
    if (hold !== null) window.scrollTo({ top: begins() + hold * NOTCH, behavior: "instant" });
    const deep = dark.toFixed(3);
    if (deep !== shade) veil.style.opacity = shade = deep;
    projection.show(now, leans, rate);
    const lean = leans.join();
    if (now === last && lean === crept) return;
    crept = lean;
    if (now !== last) timeline.time(now);
    last = now;
    const { clientWidth: width, clientHeight: height } = stage;

    for (const [layer, from, to] of on) {
      if (!layer) continue;
      const early = laid && now < from && (layer === desk || layer === paper || layer === screen);
      const seen = early || (now >= from && now <= to) ? "visible" : "hidden";
      if (layer.style.visibility !== seen) layer.style.visibility = seen;
      // What lies ready over the opening screen is not in the pointer's way.
      if (layer === desk || layer === paper) layer.style.pointerEvents = early ? "none" : "";
    }
    for (const [scene, words] of read) {
      const pointer = scene.style.visibility === "hidden" ? "none" : "";
      for (const each of words)
        if (each.style.pointerEvents !== pointer) each.style.pointerEvents = pointer;
    }

    // ---- the desk, and the way down to its top
    const taken = Math.min(1, Math.max(0, (now - design.there + HANDED) / HANDED));
    deskTop.style.opacity = String(Math.max(laid ? 0.001 : 0, taken));
    const down = eased(moves.tilt);
    const nearer = 1 + (creep(leans, "design") + creep(leans, "flat")) * (1 - down);
    const lifted = `translate3d(0, ${-down * height}px, 0)`;
    for (const layer of [deskTop, cupLayer, sheet])
      layer.style.transform = `${lifted} scale(${nearer})`;
    deskWords.style.transform = lifted;
    if (caption) caption.style.transform = lifted;
    paperTop.style.transform = `translate3d(0, ${(1 - down) * below}px, 0) scale(${1 + creep(leans, "quote") + creep(leans, "signed")})`;
    drawTravel();
    if (now <= quote.there) band.render();

    const at = layoutFor(width, height, rem);
    // ---- the words on the hall's end wall go with it
    if (parts.wall && parts.warehouse.style.visibility === "visible") {
      const { x, y, scale } = onWall(now, at, { width, height }, leans[placeAt("warehouse").index]);
      parts.wall.style.transform = `translate3d(${x.toFixed(2)}px, ${y.toFixed(2)}px, 0) scale(${scale.toFixed(4)})`;
    }

    // ---- the yard. The camera's creeping up to it is given back on the way down to the ground.
    const seen = dockSeen(now, at.frame.width);
    const ground = placeAt("shelf");
    const yard = 1 + creep(leans, "dock") * (1 - during((now - ground.from) / ground.way, 0, 0.5));
    screen.style.transform = yard > 1 ? `scale(${yard})` : "";
    truck.show(
      { ...seen, eye: overYard(now) },
      {
        away: moves.away,
        crept: yard,
        early: laid && seen.seen === 0 && now < placeAt("dock").there,
      },
    );
    shelf.come(moves.over);
    const into = placeAt("ink");
    shelf.go(Math.min(1, Math.max(0, (now - into.from) / into.way)));
    // Unseen they are still there for the keyboard, not for the pointer.
    goods.style.pointerEvents = now < share("shelf", wordsOf("shelf").come)[0] ? "none" : "";
    // Two blocks of words have one place beside them (product-showcase.module.css).
    const told = now < price.leaves + TOLD.price.come[0] ? "shelf" : "price";
    if (goods.dataset.at !== told) goods.dataset.at = told;
    rail.show(now);
  };

  /** What stands further on is sent for as the camera comes on, and put together between moves. */
  const prepare = (place: number) => {
    if (place < reached) return;
    reached = place;
    projection.ahead(place);
    const calm = player.calm();
    if (place >= print.index || (place >= quote.index && calm)) shelf.fetch();
    if (place >= placeAt("signed").index) truck.ask();
  };
  const tick = (_time: number, delta: number) => {
    player.tick(Math.min(0.25, delta / 1000));
    rail.tick();
    prepare(Math.max(reached, player.place()));
    if (!laid && player.calm()) {
      laid = true;
      last = -1;
      parts.ground.style.visibility = "visible";
    }
  };
  // The rail's names, and the way past all of it to the products, go there at once: no film is played on the way. Where
  // only the words change the film is followed there (`near`).
  const goTo = (id: Place["id"], near = false) => {
    const { index } = placeAt(id);
    if (index < 0) return;
    // What stands there is asked for now, not once the page is at rest.
    if (id === "shelf") shelf.fetch();
    if (id === "dock") truck.ask();
    window.scrollTo({ top: begins() + STOPS[index]! * NOTCH, behavior: "instant" });
    gate.still?.();
    if (!near) player.dissolve();
  };
  const rail = mountRail(parts, { goTo, now: () => Math.max(0, last) });

  const watcher = new ResizeObserver(() => {
    measure();
    truck.place();
    last = -1;
  });
  watcher.observe(stage);
  gsap.ticker.add(tick);
  gate.reach = (way) => {
    const far = player.reach(way);
    return far <= 0 || far >= JOURNEY_SPAN ? null : begins() + far * NOTCH;
  };
  shelf.heed(player.calm);
  // The sections below are measured once the journey has its height, and again when the pictures and fonts are in.
  ScrollTrigger.refresh();
  const settle = window.setTimeout(() => ScrollTrigger.refresh(), 600);

  return {
    setInk: truck.setInk,
    print: (next, name) => projection.print(next, name),
    dispose() {
      gone = true;
      gate.reach = null;
      shelf.heed(null);
      gsap.ticker.remove(tick);
      window.clearTimeout(settle);
      rail.dispose();
      watcher.disconnect();
      timeline.kill();
      context.revert();
      const clear = (element: HTMLElement | null, ...names: readonly string[]) => {
        for (const name of names) element?.style.removeProperty(name);
      };
      for (const [layer] of on)
        clear(layer, "visibility", "opacity", "transform", "pointer-events");
      for (const [, words] of read)
        for (const each of words) clear(each, "visibility", "pointer-events");
      for (const each of [deskTop, deskWords, caption, paperTop, parts.wall, parts.brow, veil])
        clear(each, "opacity", "transform");
      clear(parts.ground, "visibility");
      clear(stage, "--sheet-x", "--sheet-y");
      clear(paper, "--near", "--fine");
      delete goods.dataset.at;
      truck.dispose();
      travel?.dispose();
      projection.dispose();
      delete host.dataset.live;
      shelf.come(0);
      shelf.go(0);
    },
  };
}
