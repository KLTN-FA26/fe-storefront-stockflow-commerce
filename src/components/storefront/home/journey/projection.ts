import { LANDING_ASSETS, PRINT_ZONES } from "../data/landing-assets";
import { fetchPicture, openFilm, type Film, type Frame } from "./film";
import { PRINTS, printPlate, type PrintedPlate } from "./plate-print";
import { ARRIVES, eased, PLACES, SETS_OFF, speedAt } from "./reel";

/**
 * Loads the film and says which frame of it belongs to a moment. The pictures come one after another in the order the
 * camera needs them, decoded off the page's thread and handed to the graphics memory while nothing moves; those that
 * carry the visitor's print are printed first, and again when the name or the colour changes.
 */

/** The label under the scanner has its print once the line has crossed it: the same picture, printed. */
const LABELLED = "P9-printed";
/** The dock with the 3D truck standing at it, once there is one. */
const DOCK = "P5";
/** Seconds of one frame's exposure: a little slower than a film camera's, for a softer turn. */
const EXPOSURE = 1 / 42;
/** How much closer the lens leans in while the scroll goes through a place's room. */
const LEAN = 0.035;

const isPrinted = (id: string): id is PrintedPlate => id in PRINTS;

/** Every picture in the order it is needed; `S1-behind` is the office without the cup. */
const REEL: readonly { name: string; src: string }[] = PLACES.flatMap(({ shot, move }) => {
  if (!shot) return [];
  const own = { name: shot as string, src: LANDING_ASSETS[shot].src };
  if (shot === "S1") return [own, { name: "S1-behind", src: "/landing/real/s1-behind-cup.webp" }];
  if (move?.kind === "descend") return [{ name: "S8A", src: LANDING_ASSETS.S8A.src }, own];
  return [own];
});

export interface Projection {
  /** Whether the way into this place can be shown. */
  loaded(place: number): boolean;
  /** Everything is in: the moment for heavier things. */
  complete(): boolean;
  print(ink: string, name: string): void;
  /** The dock's picture with the truck laid on it, or without. */
  park(lay: ((on: CanvasRenderingContext2D, width: number, height: number) => void) | null): void;
  /**
   * Draws the film at a moment. `leans` says how far the scroll is through each place's room, `rate` how fast it is
   * played.
   */
  show(now: number, leans: readonly number[], rate: number): void;
  dispose(): void;
}

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

export function mountProjection({
  canvas,
  frame,
  calm,
}: {
  canvas: HTMLCanvasElement;
  /** The box the canvas fills; it is higher than the window, and which part of it is seen goes with the place. */
  frame: HTMLElement;
  /** True while nothing on the page moves. */
  calm: () => boolean;
}): Projection | null {
  const film: Film | null = openFilm(canvas);
  if (!film) return null;
  const photos = new Map<PrintedPlate, ImageBitmap>();
  const bench = document.createElement("canvas");
  let dock: ImageBitmap | null = null;
  let look = { ink: "", name: "" };
  let round = 0;
  let gone = false;
  let all = false;
  /** The place last asked for and not here yet: its pictures go before the others. */
  let wanted = 0;
  let drawn = "";

  /** Waits for a moment in which the page stands still, but never long. */
  const quiet = async () => {
    for (let tries = 0; tries < 24 && !calm() && !gone; tries += 1) await wait(50);
    await new Promise<void>((resolve) =>
      "requestIdleCallback" in window
        ? window.requestIdleCallback(() => resolve(), { timeout: 200 })
        : setTimeout(resolve, 16),
    );
  };
  const develop = (id: PrintedPlate) => {
    const photo = photos.get(id);
    if (!photo || gone) return;
    printPlate(bench, photo, id, look.ink, look.name);
    film.put(id === "P9" ? LABELLED : id, bench);
    drawn = "";
  };
  const load = async () => {
    const left = [...REEL];
    while (left.length) {
      const needed = needs(wanted);
      const urgent = left.findIndex(
        ({ name }) => needed.includes(name) || (name === "P9" && needed.includes(LABELLED)),
      );
      const [{ name, src }] = left.splice(Math.max(0, urgent), 1) as [(typeof REEL)[number]];
      const picture = await fetchPicture(src).catch(() => null);
      // The camera stands waiting for an urgent one, so there is no move for it to disturb.
      if (urgent < 0 || film.has(...needed)) await quiet();
      if (gone) return;
      if (!picture) continue;
      if (name === DOCK) dock = picture;
      if (isPrinted(name)) {
        photos.set(name, picture);
        if (name === "P9") {
          film.put(name, picture);
          await quiet();
        }
        develop(name);
      } else {
        film.put(name, picture);
        if (name !== DOCK) picture.close();
      }
      drawn = "";
    }
    all = true;
  };
  const needs = (place: number): string[] => {
    const { shot, move } = PLACES[place]!;
    if (!shot) return [];
    const before = PLACES[place - 1]?.shot;
    return [
      ...(before ? [before === "P9" ? LABELLED : before] : []),
      shot,
      ...(move?.kind === "through" ? ["S1-behind"] : []),
      ...(move?.kind === "descend" ? ["S8A"] : []),
    ];
  };

  void load();

  /** The label's box across and down the picture. */
  const label = PRINT_ZONES.carton;
  const scanner = {
    way: [label[0][0], label[1][0]],
    more: (part: number) => [part, label[0][1] - 0.004, label[3][1] + 0.004],
  };

  const indexAt = (now: number) => {
    let index = 0;
    while (index < PLACES.length - 1 && now > ARRIVES[index]!) index += 1;
    return index;
  };

  const frameAt = (now: number, leans: readonly number[], rate: number): Frame | null => {
    const index = indexAt(now);
    const close = (place: number) => 1 + LEAN * (leans[place] ?? 0);
    const place = PLACES[index]!;
    const start = (ARRIVES[index - 1] ?? 0) + SETS_OFF;
    const p = place.way ? Math.min(1, Math.max(0, (now - start) / place.way)) : 1;
    const standing = (at: number): Frame | null => {
      const { shot, beat } = PLACES[at]!;
      if (!shot) return null;
      if (shot === "P9") {
        const part = at < index ? 1 : (now - start - place.way - 0.06) / (beat - 0.14);
        return part >= 1
          ? { leg: "stand", from: LABELLED, sa: close(at) }
          : {
              leg: "stand",
              from: shot,
              to: LABELLED,
              sa: close(at),
              way: scanner.way,
              more: scanner.more(Math.max(0, part)),
            };
      }
      return { leg: "stand", from: shot, sa: shot === DOCK ? 1 : close(at) };
    };
    if (p <= 0) return standing(index - 1);
    if (p >= 1) return standing(index);
    const before = PLACES[index - 1]!.shot;
    const { shot, move, way } = place;
    if (!before || !shot || !move) return standing(index);
    const open = (speedAt(p) / way) * EXPOSURE * Math.min(1.8, Math.max(1, Math.abs(rate)));
    const leg = {
      from: before === "P9" ? LABELLED : before,
      to: shot as string,
      p: eased(p),
      open,
      sa: close(index - 1),
      sb: shot === DOCK ? 1 : close(index),
    };
    switch (move.kind) {
      case "turn":
      case "track": {
        const side = { left: [-1, 0], right: [1, 0], up: [0, -1], down: [0, 1] }[move.way];
        const passed = move.kind === "track" ? [0.14, 1] : [move.gap, 0];
        return {
          ...leg,
          leg: "pass",
          way: [...side, ...passed],
          settle: move.kind === "turn" ? (move.settle ?? 1) : 1,
        };
      }
      case "push":
        return { ...leg, leg: "push", way: [...move.at, ...move.that], more: [move.closer] };
      case "through":
        return { ...leg, leg: "through" };
      case "descend": {
        // One way down, by way of the picture taken lower: it takes over half way, at the same speed.
        const first = leg.p < 0.5;
        return {
          ...leg,
          leg: "push",
          from: first ? before : "S8A",
          to: first ? "S8A" : shot,
          p: first ? leg.p * 2 : leg.p * 2 - 1,
          open: open * 2,
          sa: first ? leg.sa : 1,
          sb: 1,
          way: first ? [0.277, 0.72, 0.47, 0.67] : [0.47, 0.68, 0.565, 0.6],
          more: [first ? 1.75 : 1.7],
        };
      }
    }
  };

  return {
    loaded(place) {
      const here = film.ready() && film.has(...needs(place));
      if (!here) wanted = place;
      return here;
    },
    complete: () => all && film.ready(),
    print(ink, name) {
      if (look.ink === ink && look.name === name) return;
      look = { ink, name };
      const mine = (round += 1);
      void (async () => {
        await wait(160);
        for (const id of [...photos.keys()]) {
          await quiet();
          if (gone || mine !== round) return;
          develop(id);
        }
      })();
    },
    park(lay) {
      if (!dock) return;
      bench.width = dock.width;
      bench.height = dock.height;
      const on = bench.getContext("2d");
      if (!on) return;
      on.drawImage(dock, 0, 0);
      lay?.(on, bench.width, bench.height);
      film.put(DOCK, bench);
      drawn = "";
    },
    show(now, leans, rate) {
      const wanted = frameAt(now, leans, rate);
      if (!wanted) return;
      // The window sees a part of the picture's height; which part goes over from one place's to the next's.
      const index = indexAt(now);
      const place = PLACES[index]!;
      const keep = (at: number) => PLACES[Math.max(0, at)]!.keep ?? 0.5;
      const start = (ARRIVES[index - 1] ?? 0) + SETS_OFF;
      const p = place.way ? eased(Math.min(1, Math.max(0, (now - start) / place.way))) : 1;
      const part = keep(index - 1) + (keep(index) - keep(index - 1)) * p;
      const window_ = (frame.offsetParent as HTMLElement | null)?.clientHeight ?? 0;
      const key = JSON.stringify([wanted, canvas.clientWidth, window_]);
      if (key === drawn) return;
      const over = frame.offsetHeight - window_;
      frame.style.transform = `translate3d(0, ${(over * (0.5 - part)).toFixed(2)}px, 0)`;
      if (film.draw(wanted)) drawn = key;
    },
    dispose() {
      gone = true;
      for (const photo of photos.values()) photo.close();
      dock?.close();
      film.dispose();
    },
  };
}
