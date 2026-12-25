import gsap from "gsap";

import type { BandStage } from "./band-stage";
import { type Shot, SHOTS } from "./papers";
import type { Parts } from "./parts";
import { FILM_LENGTH, type Place, placeAt, TOLD, WHITE, wordsOf } from "./reel";
import { EDGE_OFFSET } from "./travel";

/** The way down to the products: when it begins, as a share of the way to them, and how long it takes, in seconds. */
const DOWN = { from: 0.425, takes: 1.05 };

/** The lens's position as the style properties the stylesheet builds the picture's transform from. */
const lensAt = (to: Shot) => ({
  "--fx": to.fx,
  "--fy": to.fy,
  "--s": to.s,
  "--cx": to.cx,
  "--cy": to.cy,
  "--fit": to.fit,
});

/** Seconds from a moment on, as a second of film and how long from there; and shares of the camera's way to a place. */
const after = (at: number, [from, to]: readonly [number, number]) =>
  [at + from, to - from] as const;
export const share = (id: Place["id"], [from, to]: readonly [number, number]) => {
  const { from: sets, way } = placeAt(id);
  return [sets + way * from, way * (to - from)] as const;
};

/** What the timeline moves that is no element. */
interface Moves {
  /** How far along the counter the camera has gone. */
  leg: number;
  /** The turn from the desk down to its top: how far it has gone. */
  tilt: number;
  /** How far the truck has driven off. */
  away: number;
  /** How far the lens still is over the ground the products stand on. */
  over: number;
}

/**
 * What happens at every place, in seconds of film (reel.ts): one paused timeline, which the player sets to where the
 * scroll is. A page may be left standing anywhere, so words come and go as a whole and nothing is a thing half done.
 */
export function writeScript(parts: Parts, band: BandStage) {
  const { all, hero, desk, paper, dock, goods, rail, brow } = parts;
  const moves: Moves = { leg: 0, tilt: 0, away: 0, over: 1 };
  const timeline = gsap.timeline({ paused: true, defaults: { ease: "power2.out" } });
  const context = gsap.context(() => {
    const design = placeAt("design");
    const flat = placeAt("flat");
    const quote = placeAt("quote");
    const signed = placeAt("signed");
    const print = placeAt("print");
    const shelf = placeAt("shelf");
    const price = placeAt("price");

    /** What fades in is not seen before, unless it only comes back (`back`). */
    const fade = (
      what: HTMLElement[],
      [at, duration]: readonly [number, number],
      to: 0 | 1,
      back = false,
    ) => {
      if (!what.length) return;
      timeline.fromTo(
        what,
        { opacity: 1 - to },
        { opacity: to, duration, ease: "sine.inOut", immediateRender: to === 1 && !back },
        at,
      );
    };
    const words = (root: HTMLElement, place: Place["id"], next: Place["id"]) => {
      const dark = all("[data-shade]", root);
      const copy = all("[data-copy]", root);
      const [now, then] = [wordsOf(place), wordsOf(next)];
      // What takes the light down for them is there before they are, and as long as they are.
      fade(dark, share(place, [now.go[0], now.come[1]]), 1);
      fade(copy, share(place, now.come), 1);
      fade(copy, share(next, then.go), 0);
      fade(dark, share(next, [then.go[0], Math.min(0.6, then.come[1])]), 0);
    };

    // ---- the opening screen: its words come in by themselves, in the stylesheet; the film only takes them away.
    // Where they stand is written down at once: read back later, on a page opened further down, it would be some
    // half-way moment of their coming in, and that is how they would stay.
    const [gone, going] = share("design", wordsOf("design").go);
    timeline.fromTo(
      all("[data-body]", hero),
      { opacity: 1, y: 0 },
      { opacity: 0, y: 0, duration: going, ease: "sine.inOut" },
      gone,
    );
    timeline.fromTo(
      all("[data-plate]", hero),
      { scale: 1.03 },
      { scale: 1.15, duration: design.there, ease: "sine.inOut" },
      0,
    );
    const along = design.there - design.from;
    timeline.to(moves, { leg: 1, duration: along, ease: "none" }, design.from);
    // The cup goes along in frame, half a turn on the way, and is let fall back to its place at the desk.
    const { show: cup } = band;
    timeline.to(cup, { stand: 1, duration: along, ease: "sine.inOut" }, design.from);
    timeline.to(
      cup,
      { turn: 0.25, duration: along - 0.05, ease: "sine.inOut" },
      design.from + 0.05,
    );
    // The table's edge stays on the line the way here kept it on.
    gsap.set(all("[data-plate]", desk), { yPercent: -EDGE_OFFSET * 115, scale: 1.15 });
    fade(all("[data-copy]", desk), share("design", wordsOf("design").come), 1);

    // ---- at the desk: its words go, and the cup goes over to where they stood while the template its print was made
    // from comes out from behind it to the right, still rolled, and opens there, clear of it.
    fade(all("[data-copy]", desk), after(flat.leaves, TOLD.flat.go), 0);
    const peel = flat.leaves + 0.16;
    const long = flat.arrives - peel;
    timeline.to(cup, { stand: 2, duration: long * 0.8, ease: "sine.inOut" }, peel);
    // It is on its way before it opens, so that nothing ever shows on the cup's left, and beside the cup soon.
    timeline.to(cup, { place: 1, duration: long * 0.62, ease: "sine.inOut" }, peel);
    timeline.to(cup, { open: 0.38, duration: long * 0.29, ease: "power2.in" }, peel);
    timeline.to(cup, { open: 0.72, duration: long * 0.41, ease: "none" }, peel + long * 0.29);
    timeline.to(cup, { open: 1, duration: long * 0.24, ease: "sine.out" }, peel + long * 0.7);
    if (parts.caption) {
      fade([parts.caption], [peel + long * 0.76, long * 0.2], 1);
      fade([parts.caption], [quote.leaves, 0.2], 0);
    }

    // ---- second leg: the camera tilts down over the desk to its top. The cup and its template stay on that desk and go
    // out of the frame with it, before the papers are named.
    timeline.to(moves, { tilt: 1, duration: quote.there - quote.from, ease: "none" }, quote.from);

    // ---- the papers: the lens goes down the quote, the contract is laid over it and signed
    const [lens] = all("[data-lens]", paper);
    const tilt = all("[data-tilt]", paper);
    const page = (id: string) => all(`[data-paper="${id}"]`, paper);
    const move = (to: Shot, at: number, duration: number, ease = "sine.inOut") => {
      timeline.to(lens!, { ...lensAt(to), duration, ease }, at);
      timeline.to(tilt, { "--tilt": to.tilt, duration, ease }, at);
    };
    gsap.set(lens!, lensAt(SHOTS.arrive));
    gsap.set(tilt, { "--tilt": SHOTS.arrive.tilt });
    gsap.set(page("signed"), { xPercent: 132, yPercent: 6, rotate: 7 });
    // The lens is still turning down when the desk comes into frame; then in to the quote's head, and on to its goods.
    move(SHOTS.desk, quote.from + 0.3, quote.way - 0.6);
    move(SHOTS.quote, quote.there - 0.3, 0.7);
    move(SHOTS.goods, quote.there + 0.4, quote.arrives - quote.there - 0.4);
    // Over white paper what leads out of the header is soot: the header ends there as it is.
    const [come, went] = [wordsOf("quote"), wordsOf("print")];
    fade([brow], share("quote", [0.1, 0.4]), 0);
    fade([brow], share("print", [WHITE.to, 0.75]), 1, true);
    const told = (id: string) => all(`[data-copy="${id}"]`, paper);
    const both = told("signed").length ? told("quote") : all("[data-copy]", paper);
    fade(both, share("quote", come.come), 1);
    if (told("signed").length) {
      fade(told("quote"), after(signed.leaves, TOLD.signed.go), 0);
      fade(told("signed"), after(signed.leaves, TOLD.signed.come), 1);
      fade(told("signed"), share("print", went.go), 0);
    } else fade(both, share("print", went.go), 0);
    // Back a little while the contract's last page is laid over the quote; then in to the signatures.
    move(SHOTS.turn, signed.leaves, 0.45);
    timeline.to(
      page("signed"),
      { xPercent: 0, yPercent: 0, rotate: -0.7, duration: 0.7, ease: "power2.out" },
      signed.leaves + 0.08,
    );
    move(SHOTS.signatures, signed.leaves + 0.5, 1.1);
    // The buyer signs with the code first, the seller after.
    page("signed").forEach((sheet) =>
      all("[data-pending]", sheet).forEach((cover, row) => {
        timeline.fromTo(
          cover,
          { opacity: 1 },
          { opacity: 0, duration: 0.16, ease: "none" },
          signed.leaves + 1.15 + row * 0.32,
        );
      }),
    );
    // ---- down into the white of the signed page until it is all there is; that white is the paper of a stack at the press
    move(SHOTS.white, print.from, print.way * WHITE.to, "sine.in");
    timeline.fromTo(
      parts.paperTop,
      { opacity: 1 },
      {
        opacity: 0,
        duration: print.way * (WHITE.to - WHITE.from),
        ease: "none",
        immediateRender: false,
      },
      print.from + print.way * WHITE.from,
    );

    // ---- the places the film draws: their words over it
    words(parts.print, "print", "warehouse");
    words(parts.warehouse, "warehouse", "dock");
    words(dock, "dock", "shelf");

    // ---- the truck drives out of the picture and the camera goes down to the ground it stood on, where the products
    // are; the lens has them in focus and lets the yard behind them go. The rail goes with the journey.
    timeline.to(moves, { away: 1, duration: 1.3, ease: "none" }, shelf.leaves + 0.1);
    fade([rail], share("design", wordsOf("design").come), 1);
    fade([rail], share("shelf", wordsOf("shelf").go), 0);
    const down = shelf.from + shelf.way * DOWN.from;
    // The ground they stand on lies ready before it is seen (direct.ts): at no opacity at all it would not be painted.
    timeline.fromTo(
      parts.ground,
      { opacity: 0.001 },
      { opacity: 1, duration: 0.6, ease: "sine.inOut" },
      down,
    );
    timeline.to(moves, { over: 0, duration: DOWN.takes, ease: "power3.out" }, down);
    const last = wordsOf("shelf");
    fade(all("[data-shade]", goods), share("shelf", [last.go[0], last.come[1]]), 1);
    // The words stand beside the products and come with them; what is set about their row waits until they stand.
    fade(all('[data-copy="shelf"]', goods), share("shelf", last.come), 1);
    fade(all('[data-copy="row"]', goods), share("shelf", [0.72, 0.82]), 1);

    // ---- what the one in front costs: in the place of what was said of it, and nothing else moves
    fade(all('[data-copy="shelf"]', goods), after(price.leaves, TOLD.price.go), 0);
    fade(all('[data-copy="price"]', goods), after(price.leaves, TOLD.price.come), 1);
    // From here the products follow the camera themselves (shelf.ts).
    timeline.set({}, {}, FILM_LENGTH);
  }, parts.host);
  return { timeline, moves, context };
}
