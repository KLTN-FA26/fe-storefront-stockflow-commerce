import { LANDING_ASSETS } from "../data/landing-assets";
import { DOCK_KEEP, GROUND } from "../shelf-layout";
import { fetchPicture, type Film, type Frame, type Instant, type Leg } from "./film";
import { allRests, cardRests } from "./card";
import { quiet, soon } from "./idle";
import { DOCK, type Layout, layoutFor } from "./layout";
import { printNear, printPlate } from "./plate-print";
import { during, eased, FILM_LENGTH, type Place, placeAt, PLACES, WHITE, YARD } from "./reel";

/**
 * Loads the film and says which frame of it belongs to a moment. The pictures come one after another in the order the
 * camera needs them, decoded off the page's thread and handed to the graphics memory while nothing moves; the blanks,
 * which carry the visitor's print, are printed first, and again when the name or the colour changes.
 */

/** Seconds of one frame's exposure. */
const EXPOSURE = 1 / 70;
/** `ahead`: the place from which a picture is fetched: some ten notches of the wheel before the camera needs it. */
const REEL: readonly { name: string; src: string; ahead: Place["id"] }[] = [
  { name: "blanks", src: LANDING_ASSETS.S3.src, ahead: "counter" },
  { name: "blanksDepth", src: "/landing/real/s3-depth.webp", ahead: "counter" },
  { name: "aisle", src: LANDING_ASSETS.S6.src, ahead: "flat" },
  { name: "dock", src: DOCK.src, ahead: "quote" },
];

/** Which leg of the film a place is come to by, and stands at the end of. */
const LEG_TO: Partial<Record<Place["id"], Leg>> = {
  print: "warehouse",
  warehouse: "warehouse",
  dock: "dock",
  shelf: "dock",
  price: "dock",
  ink: "dock",
};

export interface Eye {
  /** Where the lens is over the yard, in metres (the ground is y = 0), and how far it looks down, in radians. */
  x: number;
  y: number;
  z: number;
  pitch: number;
}

const share = (now: number, id: Place["id"]) => {
  const { from, way } = placeAt(id);
  return Math.min(1, Math.max(0, (now - from) / way));
};
const mix = (a: number, b: number, t: number) => a + (b - a) * t;

/**
 * Coming close is even when each moment comes as much closer in proportion as the last; and it is one straight way when
 * one point of the window stands still. This is that point, where `point` is to end up at `goal`, `close` times larger.
 */
const still = (point: number, goal: number, close: number) => (point * close - goal) / (close - 1);

/**
 * Where the lens sets off from: so near the front stack that the white between the two names on its top sheet is all
 * there is, and how close to the dark hall behind the press it goes on. The stacks are printed long before they are seen:
 * paper is printed flat, then cut.
 */
const PAPER = { x: 0.5525, y: 0.681, close: 17 };
const HALL = { x: -0.07, y: 0.1, close: 7 };

/** Where the photograph of the blanks lies in the window at a moment, in shares of it: left, top, width and height. */
export const tableSeen = (
  now: number,
  { blanks }: Layout,
  { width, height }: { width: number; height: number },
  lean = 0,
) => {
  const p = share(now, "warehouse");
  const box = {
    x: blanks.left / width,
    y: blanks.top / height,
    w: (blanks.right - blanks.left) / width,
    h: (blanks.bottom - blanks.top) / height,
  };
  // Off the paper it fills the window with, back to the table; then on past it into the hall behind the press.
  const to = p > 0 ? HALL : PAPER;
  const goal = p > 0 ? { x: 0.46, y: 0.45 } : { x: 0.5, y: 0.5 };
  const x = still(box.x + to.x * box.w, goal.x, to.close);
  const y = still(box.y + to.y * box.h, goal.y, to.close);
  const close =
    to.close ** (p > 0 ? during(p, 0, 0.72) : 1 - during(share(now, "print"), WHITE.leaves, 1)) *
    (1 + 0.03 * lean);
  return [x + (box.x - x) * close, y + (box.y - y) * close, box.w * close, box.h * close] as const;
};

/**
 * The gate of the dock, open on the racks behind it, on the dock's photograph, and how close it is seen first: as close
 * as a dot of the photograph takes `dots` of the window's, or it would be seen that it is one.
 */
const GATE = { x: 0.893, y: 0.543, close: 4, dots: 2.3 };

/** Where the lens is in the aisle at a moment: its horizon in the window, how far down it is and how close it draws. */
const inAisle = (now: number, { aisle }: Layout, lean = 0) => {
  const { from, to } = aisle;
  const down = during(share(now, "warehouse"), 0.18, 1);
  // On down it and round to the racks on its right, which are what is seen through the dock's gate.
  const on = during(share(now, "dock"), 0, 0.62);
  const close = from.close * (to.close / from.close) ** down * (1 + 0.025 * lean) * 1.12 ** on;
  return {
    x: mix(aisle.x, 0.3, on),
    y: mix(mix(from.y, to.y, down), 0.52, on),
    at: mix(from.at, to.at, down) + 0.3 * on,
    close,
  };
};

/** Where what is lettered on the aisle's end wall lies in the window then, and what of its laid out size it has. */
export const onWall = (
  now: number,
  at: Layout,
  { width, height }: { width: number; height: number },
  lean = 0,
) => {
  const lens = inAisle(now, at, lean);
  const unit = (lens.close / (1 - lens.at)) * at.frame.height;
  const { x, y, scale } = at.aisle.words;
  return { x: lens.x * width + x * unit, y: lens.y * height + y * unit, scale: scale * unit };
};

/**
 * The dock comes out of the racks: how much of it is seen, and how close, about which point of its photograph. `across`:
 * how wide the photograph lies in the window, in its pixels.
 */
export const dockSeen = (now: number, across: number) => {
  const p = share(now, "dock");
  // On a wall of screens too it comes nearer by something.
  const first = Math.max(1.2, Math.min(GATE.close, (GATE.dots * LANDING_ASSETS.P5.width) / across));
  return {
    x: still(GATE.x, 0.5, first),
    y: still(GATE.y, 0.5, first),
    seen: during(p, YARD.comes, YARD.to),
    close: first ** (1 - during(p, YARD.comes, 1)),
  };
};

/** Where the lens is over the yard at a moment of the film. */
export const overYard = (now: number): Eye => {
  // It is down before the products come up: what is behind them has gone soft by then.
  const down = eased(Math.min(1, share(now, "shelf") / 0.7));
  return {
    x: mix(0, GROUND.x, down),
    // Forward sooner than down: what lies under it is then never nearer than the picture of the yard begins.
    y: 1.45 * (GROUND.y / 1.45) ** down,
    z: mix(0, GROUND.z, Math.sin((down * Math.PI) / 2)),
    pitch: mix(0, GROUND.pitch, down),
  };
};

interface Projection {
  /** The camera has come to this place: what it needs some way further on is fetched. */
  ahead(place: number): void;
  /** Whether the way into this place can be shown; what is `waited` for comes at once. */
  loaded(place: number, waited: boolean): boolean;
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
  film,
  canvas,
  stage,
  calm,
  rem,
  failed,
}: {
  film: Film;
  /** What it is shown on. */
  canvas: HTMLCanvasElement;
  stage: HTMLElement;
  /** True while nothing on the page moves. */
  calm: () => boolean;
  /** The page's own rem, in pixels. */
  rem: () => number;
  /** A picture is not to be had, or the film's canvas is lost: there is no film without them. */
  failed: () => void;
}): Projection {
  // The graphics memory was taken away in the middle of a visit: the screens are stacked, as without WebGL.
  const onLost = () => failed();
  canvas.addEventListener("webglcontextlost", onLost);
  let photo: ImageBitmap | null = null;
  const bench = document.createElement("canvas");
  const near = document.createElement("canvas");
  let look = { ink: "", name: "" };
  let round = 0;
  /** The print that is on the blanks, or on its way there. */
  let printing: string | null = null;
  let gone = false;
  let drawn = "";
  /** The pictures on their way, or here. */
  const sent = new Set<string>();

  const needs = (place: number): readonly string[] => {
    const leg = LEG_TO[PLACES[place]!.id];
    return leg ? film.needs(leg) : [];
  };
  /** The place the camera waits for. */
  let wanted = -1;
  const urgent = (name: string) => wanted >= 0 && needs(wanted).includes(name);
  /** The next moment for a piece of work on a picture: right after this one when the camera stands waiting for it. */
  const turn = (name: string) => () => (urgent(name) ? soon() : quiet(calm));
  /** Prints the blanks, and what the lens sees of them first in a picture of its own. */
  const develop = async () => {
    const { ink, name } = look;
    const print = `${ink}|${name}`;
    if (!photo || gone || printing === print) return;
    printing = print;
    const late = () => gone || printing !== print;
    const next = turn("blanks");
    await cardRests();
    for (const [title, canvas, steps] of [
      ["blanks", bench, printPlate(bench, photo, ink, name)],
      ["blanksNear", near, printNear(near, photo, ink, name)],
    ] as const) {
      for (const step of steps) {
        await next();
        if (late()) return;
        step();
      }
      if (!(await film.lay(title, canvas, next, late))) return;
      drawn = "";
    }
    // Another print is drawn anew; until then the two only take up memory.
    bench.width = near.width = 0;
  };
  /** One picture's way to the graphics memory. */
  const load = async (name: string, src: string) => {
    const picture = await fetchTwice(src);
    if (gone) return;
    if (!picture) return failed();
    if (name === "blanks") {
      photo = picture;
      return develop();
    }
    await film.lay(name, picture, turn(name));
    picture.close();
    drawn = "";
  };
  const send = (due: (each: (typeof REEL)[number]) => boolean) => {
    for (const each of REEL) {
      if (sent.has(each.name) || !due(each)) continue;
      sent.add(each.name);
      void load(each.name, each.src);
    }
  };

  /** One instant of a leg: the figures of its two rooms (film.ts). */
  const instant = (leg: Leg, now: number, leans: readonly number[]): Instant => {
    const { clientWidth: width, clientHeight: height } = stage;
    const at = layoutFor(width, height, rem());
    const lean = (id: "print" | "warehouse") => leans[placeAt(id).index] ?? 0;
    const aisle = inAisle(now, at, lean("warehouse"));
    if (leg === "warehouse") {
      const p = share(now, "warehouse");
      return [
        tableSeen(now, at, { width, height }, lean("print")),
        [0.012 * lean("print"), 1 - during(p, 0.36, 0.56)],
        [aisle.x, aisle.y, aisle.at, aisle.close],
        [during(p, 0.36, 0.9), during(p, 0.34, 0.54)],
      ];
    }
    const eye = overYard(now);
    const dock = dockSeen(now, at.frame.width);
    return [
      [aisle.x, aisle.y, aisle.at, aisle.close],
      [2, 1 - during(share(now, "dock"), YARD.from, YARD.dark)],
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

  const frameAt = (leg: Leg, now: number, half: number, leans: readonly number[]): Frame => {
    const { clientWidth: width, clientHeight: height } = stage;
    const opens = instant(leg, Math.max(0, now - half), leans);
    const { frame } = layoutFor(width, height, rem());
    const view = [width / frame.width, height / frame.height] as const;
    return {
      leg,
      opens,
      closes: half > 0.0004 ? instant(leg, Math.min(FILM_LENGTH, now + half), leans) : opens,
      view,
      foot: (1 - view[1]) * (0.5 - DOCK_KEEP),
    };
  };
  /** The legs that have been drawn. */
  const known = new Set<Leg>();
  /*
   * For the first frame of a leg the card takes longer than a frame lasts: each is drawn once while nothing moves, from
   * the middle of its way. The next tick draws over it.
   */
  void (async () => {
    for (const leg of ["warehouse", "dock"] as const) {
      do {
        if (!(await allRests(calm, () => gone))) return;
      } while (!film.ready());
      if (known.has(leg)) continue;
      const { from, way } = placeAt(leg);
      film.rehearse(frameAt(leg, from + way / 2, EXPOSURE / 2, []));
      drawn = "";
    }
  })();

  return {
    ahead(place) {
      send(({ ahead }) => placeAt(ahead).index <= place);
    },
    loaded(place, waited) {
      const names = needs(place);
      if (!names.length) return true;
      const here = film.ready() && film.has(...names);
      if (here && wanted === place) wanted = -1;
      if (!here && waited) {
        wanted = place;
        send(({ name }) => names.includes(name));
      }
      return here;
    },
    print(ink, name) {
      if (look.ink === ink && look.name === name) return;
      look = { ink, name };
      const mine = (round += 1);
      void (async () => {
        await wait(160);
        if (mine === round) await develop();
      })();
    },
    show(now, leans, rate) {
      const leg = legAt(now);
      const { clientWidth: width, clientHeight: height } = stage;
      if (!leg || !width || !height) return;
      const { from, there } = placeAt(now > placeAt("shelf").leaves ? "shelf" : leg);
      const moving = now > from && now < there;
      const half = moving ? (EXPOSURE / 2) * Math.min(2, Math.abs(rate)) : 0;
      const next = frameAt(leg, now, half, leans);
      const { opens, closes } = next;
      const key = JSON.stringify([leg, opens, closes, width, height, window.devicePixelRatio]);
      if (key === drawn || !film.draw(next)) return;
      drawn = key;
      known.add(leg);
    },
    dispose() {
      gone = true;
      canvas.removeEventListener("webglcontextlost", onLost);
      photo?.close();
      film.dispose();
    },
  };
}
