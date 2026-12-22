import { INKS } from "../cup-demo-artwork";

/**
 * The 3D truck as a picture, for the time until its model is here and for browsers that cannot show it: rendered by the
 * page from the same model, light and lettering (`scripts/render-truck.mjs`), one for each colour of its stripe, so nobody
 * sees the one take the other's place.
 */
export const TRUCK_STILL = {
  width: 1574,
  height: 722,
  /** Where it lies on the dock's picture and how much of its width it takes. */
  left: 0,
  top: 0.32586,
  share: 0.82625,
} as const;

export const truckStill = (ink: string) => {
  const index = INKS.findIndex(({ colour }) => colour === ink);
  return `/landing/3d/truck-${Math.max(0, index)}.webp`;
};
