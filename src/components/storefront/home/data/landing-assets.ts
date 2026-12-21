/**
 * The image slots of the home page, by the ids of the script's asset list (KICH-BAN-LANDING.md section 4). A slot
 * whose file is not supplied yet (`ready: false`) draws a designed stand-in of the same aspect ratio; dropping the
 * file at `src` and setting `ready: true` is all it takes to show it. The A5 stills are captures of the page's own
 * 3D scene and are in the repository. B1 to B5 are the photographs behind the five beats of the 3D stage
 * (2880 x 1620); until one is supplied the scene paints that place itself.
 */

export interface LandingAsset {
  src: string;
  width: number;
  height: number;
  ready: boolean;
}

const slot = (src: string, width: number, height: number, ready = false): LandingAsset => ({
  src,
  width,
  height,
  ready,
});

export const LANDING_ASSETS = {
  "A1-1": slot("/landing/A1-1.png", 1200, 1500),
  "A1-2": slot("/landing/A1-2.png", 1200, 1500),
  "A1-3": slot("/landing/A1-3.png", 1200, 1500),
  "A1-4": slot("/landing/A1-4.png", 1200, 1500),
  "A1-5": slot("/landing/A1-5.png", 1200, 1500),
  "A1-6": slot("/landing/A1-6.png", 1200, 1500),
  A2: slot("/landing/A2.webp", 2880, 1234),
  A3: slot("/landing/A3.webp", 1440, 960),
  A4: slot("/landing/A4.webp", 1440, 960),
  "A5-0": slot("/landing/A5-0.webp", 3200, 2000, true),
  "A5-1": slot("/landing/A5-1.webp", 3200, 2000, true),
  "A5-2": slot("/landing/A5-2.webp", 3200, 2000, true),
  "A5-3": slot("/landing/A5-3.webp", 3200, 2000, true),
  "A5-4": slot("/landing/A5-4.webp", 3200, 2000, true),
  "A5-5": slot("/landing/A5-5.webp", 3200, 2000, true),
  B1: slot("/landing/backdrops/beat-1.webp", 2880, 1620),
  B2: slot("/landing/backdrops/beat-2.webp", 2880, 1620),
  B3: slot("/landing/backdrops/beat-3.webp", 2880, 1620),
  B4: slot("/landing/backdrops/beat-4.webp", 2880, 1620),
  B5: slot("/landing/backdrops/beat-5.webp", 2880, 1620),
  D1: slot("/landing/D1.webp", 1240, 1754),
  D2: slot("/landing/D2.webp", 1240, 1754),
  D3: slot("/landing/D3.webp", 1240, 1754),
  D4: slot("/landing/D4.webp", 1240, 1754),
} as const satisfies Record<string, LandingAsset>;

export type LandingAssetId = keyof typeof LANDING_ASSETS;

/** The backdrop photographs that are supplied, by the beat they stand behind (0 is beat 1). */
export const STAGE_BACKDROPS: readonly { index: number; src: string }[] = (
  ["B1", "B2", "B3", "B4", "B5"] as const
).flatMap((id, index) =>
  LANDING_ASSETS[id].ready ? [{ index, src: LANDING_ASSETS[id].src }] : [],
);

/** Where the supplied truck model is served from, once its file is in `public/` (see `landing-models.ts`). */
export const TRUCK_MODEL_SRC = "/landing/models/truck.glb";
