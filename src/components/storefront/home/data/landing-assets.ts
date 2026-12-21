/**
 * The image slots of the home page (list and prompts: ANH-CAN-TAO.md). A slot whose file is not supplied yet
 * (`ready: false`) shows a stand-in; dropping the file at `src` and setting `ready: true` is all it takes to show it.
 * P0 to P5 are the photographs behind the opening screen and the five stages, C / T / F the cut-outs laid over them,
 * A1 the six products, D1 to D4 the first pages of PDFs the system's own document code rendered from its sample data.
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
  "A1-1": slot("/landing/A1-1.webp", 1200, 1500, true),
  "A1-2": slot("/landing/A1-2.webp", 1200, 1500, true),
  "A1-3": slot("/landing/A1-3.webp", 1200, 1500, true),
  "A1-4": slot("/landing/A1-4.webp", 1200, 1500, true),
  "A1-5": slot("/landing/A1-5.webp", 1200, 1500, true),
  "A1-6": slot("/landing/A1-6.webp", 1200, 1500, true),
  A2: slot("/landing/A2.webp", 2880, 1234),
  A3: slot("/landing/A3.webp", 1440, 960),
  A4: slot("/landing/A4.webp", 1440, 960),
  P0: slot("/landing/plates/p0-counter.webp", 2880, 1620, true),
  P1: slot("/landing/plates/p1-design-desk.webp", 2880, 1620, true),
  P2: slot("/landing/plates/p2-paper-desk.webp", 2880, 1620, true),
  P3: slot("/landing/plates/p3-print-floor.webp", 2880, 1620, true),
  P4: slot("/landing/plates/p4-warehouse.webp", 2880, 1620, true),
  P5: slot("/landing/plates/p5-dock-dusk.webp", 2880, 1620, true),
  C1: slot("/landing/cut/c1-cup-front.webp", 1600, 2000, true),
  C3: slot("/landing/cut/c3-carton.webp", 1600, 1360, true),
  C4: slot("/landing/cut/c4-pallet.webp", 1800, 1500, true),
  T1: slot("/landing/cut/t1-truck-side.webp", 2800, 1400, true),
  F1: slot("/landing/cut/f1-swatches.webp", 1200, 675, true),
  F3: slot("/landing/cut/f3-ink-tins.webp", 1200, 825, true),
  F4: slot("/landing/cut/f4-carton-edge.webp", 1050, 1350, true),
  F5: slot("/landing/cut/f5-bollard.webp", 675, 1350, true),
  D1: slot("/landing/D1.webp", 900, 1273, true),
  D2: slot("/landing/D2.webp", 900, 1273, true),
  D3: slot("/landing/D3.webp", 900, 1273, true),
  D4: slot("/landing/D4.webp", 900, 1273, true),
} as const satisfies Record<string, LandingAsset>;

export type LandingAssetId = keyof typeof LANDING_ASSETS;

/**
 * Where the print goes on a picture, in shares of that picture's width and height. They describe the photographs as
 * ANH-CAN-TAO.md orders them; a supplied picture that differs is corrected here, nowhere else.
 */
export const PRINT_ZONES = {
  /** C1: the cup's printable wall - its half-widths at the top and the bottom of the band, and how far its middle sags towards the lens (the cup is seen from a little above). */
  cup: { centre: 0.4945, top: 0.2, bottom: 0.83, halfTop: 0.359, halfBottom: 0.27, bow: 0.012 },
  /** C3: the label on the carton's front face. */
  carton: { left: 0.36, top: 0.42, width: 0.33, height: 0.25, skew: -2.5 },
  /** P1: the monitor's screen. */
  monitor: { left: 0.612, top: 0.075, width: 0.255, height: 0.29 },
  /** T1: the flat side of the cargo box. */
  truck: { left: 0.285, top: 0.145, width: 0.635, height: 0.455 },
} as const;
