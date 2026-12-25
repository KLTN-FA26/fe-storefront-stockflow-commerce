import { PICTURE_BOX, type ProductLook } from "./data/product-looks";

/**
 * Where the products stand on the ground at the end of the journey. Each has a home of its own in one row that goes
 * away from the lens to the right, and nothing stands before anything else; the chosen one has walked out of the row to
 * the front. Pure figures, so the tests can read them.
 */

/** The dock's photograph hangs lower than the window's middle by this share of what the window cuts off its height. */
export const DOCK_KEEP = 0.37;

/** Where the lens ends up: low over the yard before the dock. The plate P10 was drawn from the same place. */
export const GROUND = { x: 2.5, y: 0.25, z: -3, pitch: 0.084 };

/** What the picture is laid out in: the stage, and the page's column of words inside it; in pixels. */
export interface View {
  width: number;
  height: number;
  /** Where the words begin, and how wide the page's column is with its margins. */
  left: number;
  column: number;
}

export interface Thing {
  /** Height and half its width, in centimetres. */
  tall: number;
  half: number;
  /** A bag: it is far larger than a cup, so it stands further away in the row and a little smaller in front. */
  wide: boolean;
}

/** The lip of a cup reaches this far past its wall, in shares of its photograph. */
const LIP = 0.02;

/** A product's height and half its width, in centimetres, as the photograph has them. */
export function thingOf(look: ProductLook): Thing {
  const [left, right] =
    look.shape === "CUP"
      ? [look.wall.leftTop - LIP, look.wall.rightTop + LIP]
      : [look.panel.left, look.panel.right];
  const tall = (look.foot - look.top) * PICTURE_BOX.height;
  return {
    tall: look.tall,
    half: (((right - left) * PICTURE_BOX.width) / tall / 2) * look.tall,
    wide: look.shape === "BAG",
  };
}

export interface Standing {
  /** The foot's middle, in pixels of the stage. */
  x: number;
  y: number;
  /** Pixels a centimetre. */
  scale: number;
}

/** What a thing covers of the stage where it stands, in pixels. */
export interface Body {
  left: number;
  top: number;
  width: number;
  height: number;
}
export const bodyOf = ({ half, tall }: Thing, { x, y, scale }: Standing): Body => ({
  left: x - half * scale,
  top: y - tall * scale,
  width: 2 * half * scale,
  height: tall * scale,
});

/** The front one: where it stands across the column and down the stage, and the most of either it takes. */
const FRONT = { x: 0.432, foot: 0.928, cup: 0.685, bag: 0.635, wide: 0.285 } as const;

export function inFront(thing: Thing, view: View): Standing {
  const tall = (thing.wide ? FRONT.bag : FRONT.cup) * view.height;
  const scale = Math.min(
    (tall * (thing.wide ? 1 : 1 + (thing.tall - 11) * 0.012)) / thing.tall,
    (FRONT.wide * view.column) / (2 * thing.half),
  );
  return { x: view.left + FRONT.x * view.column, y: FRONT.foot * view.height, scale };
}

/** Room between the front one and what stands at either side of it, and between the row and the window's edge. */
export const CLEAR = 0.017;
/** The row's feet: how far down the stage its near and its far end are. */
const NEAR = 0.7;
const FAR = 0.6;
/** What of its place in the row a thing takes, and the most it is drawn, beside itself in front. */
const FILLS = 0.88;
const MOST = 0.44;
/** How much of the row each place takes: less, the further off. */
const share = (place: number, count: number) => 1.16 - (0.32 * place) / Math.max(1, count - 1);

const across = (things: readonly Thing[], view: View) => {
  const half = Math.max(
    ...things.map((thing) => {
      const { scale } = inFront(thing, view);
      return thing.half * scale;
    }),
  );
  const middle = view.left + FRONT.x * view.column;
  return { from: middle - half, to: middle + half };
};

/** Where the words and the flat sheet end: clear of whatever may stand in front. */
export const roomEnds = (things: readonly Thing[], view: View) =>
  across(things, view).from - CLEAR * view.column;

export interface Home extends Standing {
  /** The place in the row: its middle and its width. */
  middle: number;
  wide: number;
}

/** The homes of all of them, in one row, from the front one's side to the window's edge. */
export function homesOf(things: readonly Thing[], view: View): Home[] {
  const count = things.length;
  const from = across(things, view).to + 0.4 * CLEAR * view.column;
  const to = Math.min(view.width - CLEAR * view.column, view.left + 1.05 * view.column);
  const all = things.reduce((sum, _, place) => sum + share(place, count), 0);
  let start = from;
  return things.map((thing, place) => {
    const wide = ((to - from) * share(place, count)) / all;
    const middle = start + wide / 2;
    start += wide;
    const scale = Math.min((wide * FILLS) / (2 * thing.half), MOST * inFront(thing, view).scale);
    const back = place / Math.max(1, count - 1);
    return { x: middle, y: (NEAR + (FAR - NEAR) * back) * view.height, scale, middle, wide };
  });
}

/**
 * On its way from its home (0) to the front (1). It comes nearer by even steps and in one straight line over the floor,
 * so its foot goes with its size.
 */
export function between(home: Standing, front: Standing, out: number): Standing {
  const scale = home.scale * (front.scale / home.scale) ** out;
  const way = (scale - home.scale) / (front.scale - home.scale);
  return { x: home.x + (front.x - home.x) * way, y: home.y + (front.y - home.y) * way, scale };
}

/** How long the one before is on its way home, and how long after it the new one sets off and takes; in seconds. */
export const WALK = { home: 0.6, after: 0.32, out: 0.8 } as const;
