/**
 * The image slots of the home page (list and prompts: ANH-CAN-TAO.md). A slot whose file is not supplied yet
 * (`ready: false`) shows a stand-in; dropping the file at `src` and setting `ready: true` is all it takes to show it.
 * P0 to P5 are the photographs behind the opening screen and the five stages, C / T / F the cut-outs laid over them,
 * A1 the six products, D1 to D4 captures of the system's own PDFs. The A5 pictures are the stand-ins of the stages.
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
  P0: slot("/landing/plates/p0-counter.webp", 2880, 1620),
  P1: slot("/landing/plates/p1-design-desk.webp", 2880, 1620),
  P2: slot("/landing/plates/p2-paper-desk.webp", 2880, 1620),
  P3: slot("/landing/plates/p3-print-floor.webp", 2880, 1620),
  P4: slot("/landing/plates/p4-warehouse.webp", 2880, 1620),
  P5: slot("/landing/plates/p5-dock-dusk.webp", 2880, 1620),
  C1: slot("/landing/cut/c1-cup-front.png", 1600, 2000),
  C3: slot("/landing/cut/c3-carton.png", 2000, 1700),
  C4: slot("/landing/cut/c4-pallet.png", 2400, 2000),
  T1: slot("/landing/cut/t1-truck-side.png", 3200, 1600),
  F1: slot("/landing/cut/f1-swatches.png", 1600, 900),
  F3: slot("/landing/cut/f3-ink-tins.png", 1600, 1100),
  F4: slot("/landing/cut/f4-carton-edge.png", 1400, 1800),
  F5: slot("/landing/cut/f5-bollard.png", 900, 1800),
  D1: slot("/landing/D1.webp", 1240, 1754),
  D2: slot("/landing/D2.webp", 1240, 1754),
  D3: slot("/landing/D3.webp", 1240, 1754),
  D4: slot("/landing/D4.webp", 1240, 1754),
} as const satisfies Record<string, LandingAsset>;

export type LandingAssetId = keyof typeof LANDING_ASSETS;

/**
 * Where the print goes on a picture, in shares of that picture's width and height. They describe the photographs as
 * ANH-CAN-TAO.md orders them; a supplied picture that differs is corrected here, nowhere else.
 */
export const PRINT_ZONES = {
  /** C1: the cup's printable wall - its half-widths at the top and the bottom of the band, and how far the band bows. */
  cup: { centre: 0.5, top: 0.2, bottom: 0.82, halfTop: 0.372, halfBottom: 0.283, bow: 0.006 },
  /** C3: the label on the carton's front face. */
  carton: { left: 0.2, top: 0.4, width: 0.26, height: 0.2, skew: 7 },
  /** T1: the flat side of the cargo box. */
  truck: { left: 0.34, top: 0.1, width: 0.6, height: 0.56 },
} as const;
