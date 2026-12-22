import { LANDING_ASSETS } from "../data/landing-assets";
import { DOCK_KEEP, GROUND } from "../shelf-layout";
import { fetchPicture, openFilm, type Film, type Frame, type Instant, type Leg } from "./film";
import { layoutFor } from "./layout";
import { printPlate } from "./plate-print";
import { alongPrint, during, eased, FILM_LENGTH, placeAt, PRINT_STRIP, PLACES } from "./reel";

/**
 * Loads the film and says which frame of it belongs to a moment. The pictures come one after another in the order the
 * camera needs them, decoded off the page's thread and handed to the graphics memory while nothing moves; the blanks,
 * which carry the visitor's print, are printed first, and again when the name or the colour changes.
 */

/** Seconds of one frame's exposure. */
const EXPOSURE = 1 / 70;
/** Dark between two rooms, in windows: the wall's end, the roof's thickness. */
export const WALL = 0.16;
const ROOF = 0.07;
/** How far along the strip of the press and the aisle the lens is, in windows. */
export const pastWall = (now: number) => {
  const { from, way } = placeAt("warehouse");
  return (1 + WALL) * during(Math.min(1, Math.max(0, (now - from) / way)), 0, 0.72);
};

const REEL: readonly { name: string; src: string }[] = [
  { name: "blanks", src: LANDING_ASSETS.S3.src },
  { name: "blanksDepth", src: "/landing/real/s3-depth.webp" },
  { name: "aisle", src: LANDING_ASSETS.S6.src },
  { name: "sky", src: LANDING_ASSETS.S8.src },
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

const curve = (a: number, b: number, c: number, d: number, t: number) => {
  const u = 1 - t;
  return a * u * u * u + 3 * b * u * u * t + 3 * c * u * t * t + d * t * t * t;
};

/** The way over the roof and down to the dock, 0 to 1: one curve, so it never stops in the air. */
export const flight = (t: number): Eye => ({
  x: curve(-1.5, -4, -2, 0, t),
  y: curve(8, 27, 15, 1.45, t),
  z: curve(-22, 0, 22, 0, t),
  pitch: curve(0.62, 0.86, 0.34, 0, t),
});

const dockShare = (now: number) => {
  const { from, way } = placeAt("dock");
  return eased(Math.min(1, Math.max(0, (now - from) / way)));
};
/** Leaving the aisle: the share of the whole way in which the roof is gone through. */
const THROUGH = 0.36;
const out = (share: number) => {
  const left = 1 - Math.min(1, share / THROUGH);
  return (1 + ROOF) * (1 - left * left);
};
/** Where the lens is over the yard at a moment of the film, and whether the yard fills the window yet. */
export const overYard = (now: number): Eye & { whole: boolean } => {
  const share = dockShare(now);
  const { from, way } = placeAt("shelf");
  // It is down before the products come up: what is behind them has gone soft by then.
  const down = eased(Math.min(1, Math.max(0, (now - from) / (way * 0.7))));
  const above = flight(Math.min(1, Math.max(0, (share - 0.1) / 0.9)));
  const to = (a: number, b: number) => a + (b - a) * down;
  return {
    x: to(above.x, GROUND.x),
    // It comes down first and goes forward close over the ground.
    y: above.y * (GROUND.y / above.y) ** Math.min(1, down * 1.12),
    z: to(above.z, GROUND.z),
    pitch: to(above.pitch, GROUND.pitch),
    whole: share >= THROUGH,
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
  /** A picture is not to be had: there is no film without it. */
  failed: () => void;
}): Projection | null {
  const film: Film | null = openFilm(canvas);
  if (!film) return null;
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
      if (name === "blanks") {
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
    const at = layoutFor(stage.clientWidth, stage.clientHeight);
    const { width, height } = { width: stage.clientWidth, height: stage.clientHeight };
    const lean = (id: "print" | "warehouse") => leans[placeAt(id).index] ?? 0;
    const table = (aside: number, close: number) => [
      [
        at.blanks.left / width,
        at.blanks.top / height,
        (at.blanks.right - at.blanks.left) / width,
        (at.blanks.bottom - at.blanks.top) / height,
      ],
      [aside, close],
    ];
    if (leg === "warehouse") {
      const { from, way } = placeAt("warehouse");
      const p = Math.min(1, Math.max(0, (now - from) / way));
      // Past the wall first, then on down the aisle: the second move is under way before the first has ended.
      const along = pastWall(now);
      const deep = 0.05 + 0.13 * during(p, 0.22, 1) + 0.02 * lean("warehouse");
      return {
        along,
        rooms: [
          // The table comes in from the side (direct.ts slides it in); what is near on it runs ahead a little.
          ...table(
            0.012 * lean("print") + 0.05 * along - 0.05 * (PRINT_STRIP - alongPrint(now)),
            1 + 0.03 * lean("print"),
          ),
          [at.aisle.x + 0.1 * (1 - during(p, 0.1, 1)), at.aisle.y, deep, 0],
          [],
        ],
      };
    }
    const share = dockShare(now);
    const eye = overYard(now);
    const along = out(share);
    return {
      along,
      rooms: [
        [
          at.aisle.x,
          at.aisle.y + 0.1 * along,
          0.18 + 0.02 * lean("warehouse") + 0.04 * along,
          0.2 * along,
        ],
        [],
        [eye.x, eye.y, eye.z, eye.pitch],
        [during(share, 0.62, 0.95)],
      ],
    };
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
        gap: leg === "warehouse" ? WALL : ROOF,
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
      photo?.close();
      film.dispose();
    },
  };
}
