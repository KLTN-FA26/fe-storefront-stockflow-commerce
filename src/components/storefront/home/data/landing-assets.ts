/**
 * The image slots of the home page, by the ids of the script's asset list (KICH-BAN-LANDING.md section 4). A slot
 * whose file is not supplied yet (`ready: false`) draws a designed stand-in of the same aspect ratio; dropping the
 * file at `src` and setting `ready: true` is all it takes to show it. The A5 stills are captures of the page's own
 * 3D scene and are in the repository.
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
  "A5-0": slot("/landing/A5-0.webp", 1600, 1000, true),
  "A5-1": slot("/landing/A5-1.webp", 1600, 1000, true),
  "A5-2": slot("/landing/A5-2.webp", 1600, 1000, true),
  "A5-3": slot("/landing/A5-3.webp", 1600, 1000, true),
  "A5-4": slot("/landing/A5-4.webp", 1600, 1000, true),
  "A5-5": slot("/landing/A5-5.webp", 1600, 1000, true),
  D1: slot("/landing/D1.webp", 1240, 1754),
  D2: slot("/landing/D2.webp", 1240, 1754),
  D3: slot("/landing/D3.webp", 1240, 1754),
  D4: slot("/landing/D4.webp", 1240, 1754),
} as const satisfies Record<string, LandingAsset>;

export type LandingAssetId = keyof typeof LANDING_ASSETS;
