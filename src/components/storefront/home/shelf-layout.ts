import { PICTURE_BOX, type ProductLook } from "./data/product-looks";

/**
 * Where the products stand on the ground at the end of the journey. One camera, one floor: a thing's foot, its size
 * and how far off it looks all come from the one figure of how far away it is, so nothing floats and nothing is out of
 * scale beside its neighbour. Pure figures, so the tests can read them.
 */

/** The dock's photograph hangs lower than the window's middle by this share of what the window cuts off its height. */
export const DOCK_KEEP = 0.37;

/** Where the lens ends up: low over the yard before the dock. The plate P10 was drawn from the same place. */
export const GROUND = { x: 2.5, y: 0.25, z: -3, pitch: 0.084 };
/** The height of the horizon in that last picture, in pixels of a stage of this size. */
export const groundHorizon = (width: number, height: number) => {
  const tall = (Math.max(width, (height * 16) / 9) * 9) / 16;
  return (
    height / 2 + (tall - height) * (0.5 - DOCK_KEEP) - (Math.tan(GROUND.pitch) / 0.6115) * tall
  );
};

/** Each place on the floor: how many times further off than the front one, and where across the window. */
export const SPOTS: readonly { far: number; x: number }[] = [
  { far: 1, x: 0.508 },
  { far: 2.1, x: 0.8 },
  { far: 2.9, x: 0.935 },
  { far: 3.6, x: 0.722 },
  { far: 4.3, x: 0.87 },
  { far: 5, x: 0.664 },
];
/** Where the front one's foot is, in shares of the stage's height. */
const FRONT = 0.935;
/** How tall the front one is drawn, in shares of the stage's height, by its own height in centimetres. */
const tallest = (cm: number) => Math.min(0.78, 0.7 + (cm - 11) * 0.009);

const mix = (a: number, b: number, t: number) => a + (b - a) * t;

export interface Standing {
  /** The foot's middle, in pixels of the stage. */
  x: number;
  y: number;
  /** Pixels a centimetre. */
  scale: number;
  far: number;
}

/** Where the product at `index` stands while the line has moved `at` places on (a fraction while it moves). */
export function standing(
  index: number,
  at: number,
  heights: readonly number[],
  { width, height, horizon }: { width: number; height: number; horizon: number },
): Standing {
  const count = heights.length;
  const turns = (value: number) => ((value % count) + count) % count;
  const away = turns(index - at);
  const from = Math.floor(away);
  const between = away - from;
  const spot = (place: number) => SPOTS[place % count] ?? SPOTS.at(-1)!;
  // Distances go by their ratios, or the camera would seem to slow down as it comes close.
  const far = Math.exp(mix(Math.log(spot(from).far), Math.log(spot(from + 1).far), between));
  const x = mix(spot(from).x, spot(from + 1).x, between);
  // The camera stands as close as the front one asks for; between two it changes as evenly as the rest.
  const front = Math.floor(at);
  const share = (place: number) => {
    const cm = heights[turns(place)]!;
    return tallest(cm) / cm;
  };
  const scale = Math.exp(mix(Math.log(share(front)), Math.log(share(front + 1)), at - front));
  return {
    x: x * width,
    y: horizon + (FRONT * height - horizon) / far,
    scale: (scale * height) / far,
    far,
  };
}

/** Room kept between the window's edge and what stands nearest it, and between two bags side by side; in pixels. */
const CLEAR = 24;

export interface Thing {
  /** Height and half its width, in centimetres. */
  tall: number;
  half: number;
  /** A bag: a flat front as wide as it is tall, which hides what a cup's taper would let through. */
  wide: boolean;
}

/** A product's height and half its width, in centimetres, as the photograph has them. */
export function thingOf(look: ProductLook): Thing {
  const [left, right] =
    look.shape === "CUP"
      ? [look.wall.leftTop - 0.02, look.wall.rightTop + 0.02]
      : [look.panel.left, look.panel.right];
  const tall = (look.foot - look.top) * PICTURE_BOX.height;
  return {
    tall: look.tall,
    half: (((right - left) * PICTURE_BOX.width) / tall / 2) * look.tall,
    wide: look.shape === "BAG",
  };
}

/**
 * Where everything stands while the line has moved `at` places on. Nothing but the front one reaches the window's
 * edge, and of two bags one after the other the farther stands a step further back and clear of the nearer.
 */
export function lineUp(
  things: readonly Thing[],
  at: number,
  view: { width: number; height: number; horizon: number },
): Standing[] {
  const count = things.length;
  const heights = things.map((thing) => thing.tall);
  const away = (index: number) => (((index - at) % count) + count) % count;
  /** 1 at a place, 0 a whole place before and after it. */
  const near = (index: number, place: number) => Math.max(0, 1 - Math.abs(away(index) - place));
  const line = things.map((_, index) => standing(index, at, heights, view));
  const right = view.width - CLEAR;
  things.forEach((thing, index) => {
    const behind = things[(index + 1) % count];
    if (!thing.wide || !behind?.wide) return;
    const here = near(index, 1);
    if (!here) return;
    // The two bags stand at the first two places behind the front one.
    const next = (index + 1) % count;
    const back = line[next]!;
    const far = back.far * (1 + 0.14 * here);
    const [scale, y] = [
      (back.scale * back.far) / far,
      view.horizon + ((back.y - view.horizon) * back.far) / far,
    ];
    const x = Math.min(back.x, right - behind.half * scale);
    line[next] = { x: mix(back.x, x, here), y, scale, far };
    const mine = line[index]!;
    const clear = x - behind.half * scale - CLEAR - thing.half * mine.scale;
    line[index] = { ...mine, x: mix(mine.x, Math.min(mine.x, clear), here) };
  });
  return line.map((each, index) => {
    const behind = Math.min(1, away(index), count - away(index));
    const x = Math.min(each.x, right - things[index]!.half * each.scale);
    return { ...each, x: mix(each.x, x, behind) };
  });
}

/** The shorter way round from one product to another. */
export const shortest = (from: number, to: number, count: number) => {
  const step = (((to - from) % count) + count) % count;
  return step > count / 2 ? step - count : step;
};
