/**
 * The truck's own measures, read off its model by scripts/measure-truck.mjs: in metres, the truck standing on the ground
 * with its middle over the origin and facing along -x. The side the lens sees is the one at z > 0.
 */
export const LENGTH = 6.8;
/** From the model's own numbers to metres: so many times larger, then moved by so much. */
export const SCALE = 3.583;
export const SHIFT = [0.004, 1.486, 0.007] as const;

/** The cargo box. */
export const BOX = {
  front: -1.75,
  rear: 3.355,
  top: 2.95,
  bottom: 0.924,
  left: -1.174,
  right: 1.175,
} as const;
export const BOX_LENGTH = BOX.rear - BOX.front;
export const BOX_HEIGHT = BOX.top - BOX.bottom;
export const BOX_WIDTH = BOX.right - BOX.left;
export const BOX_MIDDLE = {
  x: (BOX.front + BOX.rear) / 2,
  y: (BOX.top + BOX.bottom) / 2,
} as const;

export const NOSE = -LENGTH / 2;
/** Where the axles are along it; how high over the ground, which is how large the wheels are. */
export const AXLES = { front: -2.18, rear: 1.58, radius: 0.42 } as const;
/** Where the middles of the rims are that the lens sees, and the holes around each. */
export const RIMS = { front: -2.242, rear: 1.54, high: 0.4 } as const;
export const RIM_HOLES = { count: 8, out: 0.182, radius: 0.022 } as const;

type Spot = readonly [x: number, y: number, z: number];
export const HEADLAMPS: readonly Spot[] = [
  [-3.258, 0.95, 0.869],
  [-3.261, 0.95, -0.869],
];
export const ROOF_LAMPS: readonly Spot[] = [
  [-2.715, 2.45, -0.705],
  [-2.841, 2.45, 0],
  [-2.718, 2.45, 0.705],
];
