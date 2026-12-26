import type { PrintAreaCode, ProductKind } from "../template/schema";

const DEG = Math.PI / 180;

/** How a kind of product is looked at; elevations are above the horizon, in radians. */
export type Stance = {
  /** From how high and how low the customer may look at it, as angles from straight above. */
  polar: { min: number; max: number };
  /** Where the home view looks from; `null`: as its shape says (`homeElevation`). */
  home: number | null;
  /** Looked at from higher or lower than this, a wall is no longer what the customer sees. */
  steep: number;
  /** Where a wall is then faced from; `null`: from as high as the home view. */
  wall: number | null;
};

const UPRIGHT: Stance = {
  polar: { min: 0.15 * Math.PI, max: 0.85 * Math.PI },
  home: null,
  steep: 40 * DEG,
  wall: null,
};

/** Its lid carries the print that is seen first and its base is printed too: from almost straight above to below. */
const BOX: Stance = {
  polar: { min: 0.02 * Math.PI, max: 0.98 * Math.PI },
  home: 38 * DEG,
  steep: 26 * DEG,
  wall: 18 * DEG,
};

export const stanceOf = (kind: ProductKind): Stance => (kind === "parametric-box" ? BOX : UPRIGHT);

/**
 * Where the camera faces each surface from: its azimuth (0 = +Z, towards +X for positive angles), and for a box's lid
 * and base, which read from its front, how far above or below.
 */
export const FACE_VIEW: Readonly<Record<PrintAreaCode, { azimuth: number; elevation?: number }>> = {
  BODY: { azimuth: 0 },
  FRONT: { azimuth: 0 },
  RIGHT: { azimuth: Math.PI / 2 },
  BACK: { azimuth: Math.PI },
  LEFT: { azimuth: -Math.PI / 2 },
  TOP: { azimuth: 0, elevation: 66 * DEG },
  BOTTOM: { azimuth: 0, elevation: -62 * DEG },
};

/** Into a box whose lid is up. */
export const OPEN_BOX_VIEW = { azimuth: 0, elevation: 36 * DEG, zoom: 1 };
