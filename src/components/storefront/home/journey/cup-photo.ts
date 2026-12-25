import { SEASON } from "../cup-demo-artwork";
import { LANDING_ASSETS } from "../data/landing-assets";
import { fetchPicture } from "./film";

/** As fine as the cup is ever drawn. */
export const CUP_SIZE = { width: 1200, height: 1500 } as const;

/** What the warm lamps of the rooms leave of the studio's white light, a share of each colour (scripts/light-cup.py). */
export const ROOM_LIGHT = [0.975, 0.957, 0.928] as const;

/**
 * The cup with the season's first ink and the site's own name: the opening screen is whole with it from its first frame.
 * Saved from the page itself, the film's sheet (band-scene.ts) over the cup before it begins to turn, so that nothing is
 * seen to change when the sheet comes; to be saved anew when the photograph, the design or the first ink changes.
 */
export const CUP_SAMPLE = `/landing/cut/c1-cup-${SEASON}.webp`;

let photo: Promise<ImageBitmap> | null = null;

/** The photograph of the blank cup as it looks in those rooms, loaded once for every cup on the page. */
export function cupPhoto(): Promise<ImageBitmap> {
  photo ??= fetchPicture(LANDING_ASSETS.C2.src, { premultiplyAlpha: "default" }).catch(
    (error: unknown) => {
      photo = null;
      throw error;
    },
  );
  return photo;
}
