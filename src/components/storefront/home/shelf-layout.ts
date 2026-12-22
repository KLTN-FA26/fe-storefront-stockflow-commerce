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

/** The shorter way round from one product to another. */
export const shortest = (from: number, to: number, count: number) => {
  const step = (((to - from) % count) + count) % count;
  return step > count / 2 ? step - count : step;
};
