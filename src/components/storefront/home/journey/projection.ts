import { LANDING_ASSETS } from "../data/landing-assets";
import { DOCK_KEEP, GROUND } from "../shelf-layout";
import { fetchPicture, openFilm, type Film, type Frame, type Instant, type Leg } from "./film";
import { layoutFor } from "./layout";
import { printPlate } from "./plate-print";
import { during, eased, FILM_LENGTH, placeAt, PLACES } from "./reel";

/**
 * Loads the film and says which frame of it belongs to a moment. The pictures come one after another in the order the
 * camera needs them, decoded off the page's thread and handed to the graphics memory while nothing moves; the blanks,
 * which carry the visitor's print, are printed first, and again when the name or the colour changes.
 */

/** Seconds of one frame's exposure. */
const EXPOSURE = 1 / 70;
const REEL: readonly { name: string; src: string }[] = [
  { name: "bare", src: LANDING_ASSETS.S3.src },
  { name: "blanksDepth", src: "/landing/real/s3-depth.webp" },
  { name: "aisle", src: LANDING_ASSETS.S6.src },
  { name: "dock", src: LANDING_ASSETS.P5.src },
];

/** Which leg of the film a place is come to by, and stands at the end of. */
const LEG_TO: Partial<Record<(typeof PLACES)[number]["id"], Leg>> = {
  print: "warehouse",
  warehouse: "warehouse",
  dock: "dock",
  shelf: "dock",
};

export interface Eye {
  /** Where the lens is over the yard, in metres (the ground is y = 0), and how far it looks down, in radians. */
  x: number;
  y: number;
  z: number;
  pitch: number;
}

const share = (now: number, id: (typeof PLACES)[number]["id"]) => {
  const { from, way } = placeAt(id);
  return Math.min(1, Math.max(0, (now - from) / way));
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Coming close is even when each moment comes as much closer in proportion as the last; and it is one straight way when
 * one point of the window stands still. This is that point, where `point` is to end up at `goal`, `close` times larger.
 */
const still = (point: number, goal: number, close: number) => (point * close - goal) / (close - 1);

/** How close to the paper of the front stack the lens sets off from, and how close to the dark hall it goes. */
const PAPER = { x: 0.553, y: 0.607, close: 9.5 };
const HALL = { x: -0.07, y: 0.1, close: 7 };
/** The gate of the dock, open on the racks behind it, on the dock's photograph, and how close it is seen first. */
const GATE = { x: 0.893, y: 0.543, close: 7 };
const GATE_STILL = { x: still(GATE.x, 0.5, GATE.close), y: still(GATE.y, 0.5, GATE.close) };

/** When the signed paper gives way to the paper of the stack, in shares of the way there: both fill the window. */
export const WHITE = { from: 0.4, to: 0.54 };

/** The dock comes out of the racks: how much of it is seen, and how close, about which point of its photograph. */
export const dockSeen = (now: number) => {
  const p = share(now, "dock");
  return {
    ...GATE_STILL,
    seen: during(p, 0.42, 0.53),
    close: GATE.close ** (1 - during(p, 0.4, 1)),
  };
};

/** Where the lens is over the yard at a moment of the film. */
export const overYard = (now: number): Eye => {
  // It is down before the products come up: what is behind them has gone soft by then.
  const down = eased(Math.min(1, share(now, "shelf") / 0.7));
  return {
    x: mix(0, GROUND.x, down),
    // It comes down first and goes forward close over the ground.
    y: 1.45 * (GROUND.y / 1.45) ** Math.min(1, down * 1.12),
    z: mix(0, GROUND.z, down),
    pitch: mix(0, GROUND.pitch, down),
  };
};

export interface Projection {
  /** Whether the way into this place can be shown. */
  loaded(place: number): boolean;
  /** Everything is in: the moment for heavier things. */
  complete(): boolean;
  print(ink: string, name: string): void;
  /** Draws the film at a moment. `leans` says how far the scroll is through each place's room. */
  show(now: number, leans: readonly number[], rate: number): void;
  dispose(): void;
}

const fetchTwice = (src: string) =>
  fetchPicture(src)
    .catch(() => wait(1500).then(() => fetchPicture(src)))
    .catch(() => null);

const wait = (ms: number) => new Promise((resolve) => window.setTimeout(resolve, ms));

export function mountProjection({
  canvas,
  stage,
  calm,
  failed,
}: {
  canvas: HTMLCanvasElement;
  stage: HTMLElement;
  /** True while nothing on the page moves. */
  calm: () => boolean;
  /** A picture is not to be had, or the film's canvas is lost: there is no film without them. */
  failed: () => void;
}): Projection | null {
  const film: Film | null = openFilm(canvas);
  if (!film) return null;
  // The graphics memory was taken away in the middle of a visit: the screens are stacked, as without WebGL.
  const onLost = () => failed();
  canvas.addEventListener("webglcontextlost", onLost);
  let photo: ImageBitmap | null = null;
  const bench = document.createElement("canvas");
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
  const develop = () => {
    if (!photo || gone) return;
    printPlate(bench, photo, look.ink, look.name);
    film.put("blanks", bench);
    drawn = "";
  };
  const needs = (place: number): readonly string[] => {
    const leg = LEG_TO[PLACES[place]!.id];
    return leg ? film.needs(leg) : [];
  };
  const load = async () => {
    // All are sent for at once; what waits its turn is only their way to the graphics memory.
    const left = REEL.map(({ name, src }) => ({ name, coming: fetchTwice(src) }));
    while (left.length) {
      const needed = needs(wanted);
      const urgent = left.findIndex(({ name }) => needed.includes(name));
      const [{ name, coming }] = left.splice(Math.max(0, urgent), 1) as [(typeof left)[number]];
      const picture = await coming;
      // The camera stands waiting for an urgent one, so there is no move for it to disturb.
      if (urgent < 0 || film.has(...needed)) await quiet();
      if (gone) return;
      if (!picture) return failed();
      if (name === "bare") {
        film.put(name, picture);
        photo = picture;
        develop();
      } else {
        film.put(name, picture);
        picture.close();
      }
      drawn = "";
    }
    all = true;
  };
  void load();

  /** One instant of a leg: the figures of its two rooms (film.ts). */
  const instant = (leg: Leg, now: number, leans: readonly number[]): Instant => {
    const { clientWidth: width, clientHeight: height } = stage;
    const at = layoutFor(width, height);
    const lean = (id: "print" | "warehouse") => leans[placeAt(id).index] ?? 0;
    if (leg === "warehouse") {
      const back = share(now, "print");
      const p = share(now, "warehouse");
      const box = {
        x: at.blanks.left / width,
        y: at.blanks.top / height,
        w: (at.blanks.right - at.blanks.left) / width,
        h: (at.blanks.bottom - at.blanks.top) / height,
      };
      // Off the paper it fills the window with, back to the table; then on past it into the hall behind the press.
      const to = p > 0 ? HALL : PAPER;
      const goal = p > 0 ? { x: at.aisle.x - 0.12, y: 0.45 } : { x: 0.5, y: 0.5 };
      const point = { x: box.x + to.x * box.w, y: box.y + to.y * box.h };
      const [x, y] = [still(point.x, goal.x, to.close), still(point.y, goal.y, to.close)];
      const close =
        to.close ** (p > 0 ? during(p, 0, 0.72) : 1 - during(back, WHITE.from, 1)) *
        (1 + 0.03 * lean("print"));
      return [
        [x + (box.x - x) * close, y + (box.y - y) * close, box.w * close, box.h * close],
        [0.012 * lean("print"), during(back, 0.62, 1) * 1.1, 1 - during(p, 0.36, 0.62)],
        [at.aisle.x, at.aisle.y, mix(-0.02, 0.18, during(p, 0.2, 1)) + 0.02 * lean("warehouse")],
        [during(p, 0.42, 1), during(p, 0.38, 0.62)],
      ];
    }
    const p = share(now, "dock");
    const eye = overYard(now);
    const dock = dockSeen(now);
    return [
      // On down the aisle and round to the racks on its right, which are what is seen through the dock's gate.
      [
        mix(at.aisle.x, 0.3, during(p, 0, 0.62)),
        at.aisle.y,
        mix(0.18, 0.5, during(p, 0, 0.62)) + 0.02 * lean("warehouse"),
      ],
      [2, 1 - dock.seen],
      [eye.x, eye.y, eye.z, eye.pitch],
      [dock.x - 0.5, dock.y - 0.5, dock.close, dock.seen],
    ];
  };

  /** The leg a moment belongs to: the one under way, else the one that ends where the camera stands. */
  const legAt = (now: number): Leg | null => {
    for (const id of ["dock", "warehouse", "print"] as const)
      if (now > placeAt(id).leaves) return LEG_TO[id]!;
    return null;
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
        await quiet();
        if (!gone && mine === round) develop();
      })();
    },
    show(now, leans, rate) {
      const leg = legAt(now);
      const { clientWidth: width, clientHeight: height } = stage;
      if (!leg || !width || !height) return;
      const id = leg === "dock" ? "dock" : leg;
      const { from, there } = placeAt(
        id === "dock" && now > placeAt("shelf").leaves ? "shelf" : id,
      );
      const moving = now > from && now < there;
      const half = moving ? (EXPOSURE / 2) * Math.min(2, Math.abs(rate)) : 0;
      const opens = instant(leg, Math.max(0, now - half), leans);
      const closes = half > 0.0004 ? instant(leg, Math.min(FILM_LENGTH, now + half), leans) : opens;
      const { frame } = layoutFor(width, height);
      const view = [width / frame.width, height / frame.height] as const;
      const next: Frame = {
        leg,
        opens,
        closes,
        view,
        foot: (1 - view[1]) * (0.5 - DOCK_KEEP),
      };
      const key = JSON.stringify([leg, opens, closes, width, height, window.devicePixelRatio]);
      if (key !== drawn && film.draw(next)) drawn = key;
    },
    dispose() {
      gone = true;
      canvas.removeEventListener("webglcontextlost", onLost);
      photo?.close();
      film.dispose();
    },
  };
}
