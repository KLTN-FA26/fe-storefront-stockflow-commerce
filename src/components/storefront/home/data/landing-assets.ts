/**
 * The image slots of the home page (list and prompts: ANH-CAN-TAO.md). A slot whose file is not supplied yet
 * (`ready: false`) shows a stand-in; dropping the file at `src` and setting `ready: true` is all it takes to show it.
 * P are the photographs behind the opening screen and the stages, S the places the camera passes between them (the
 * plant and the warehouse, checked against the real process: QUY-TRINH-THAT.md), C / T / F the cut-outs laid over them,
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
  P0: slot("/landing/plates/p0-counter.webp", 2880, 1620, true),
  P1: slot("/landing/plates/p1-design-desk.webp", 2880, 1620, true),
  P5: slot("/landing/plates/p5-dock-dusk.webp", 2880, 1620, true),
  P7: slot("/landing/plates/p7-proof.webp", 2240, 1260, true),
  P8: slot("/landing/plates/p8-desk-sheet.webp", 1672, 941, true),
  P9: slot("/landing/plates/p9-receiving.webp", 2240, 1260, true),
  S1: slot("/landing/real/s1-office-window.webp", 2240, 1260, true),
  S2: slot("/landing/real/s2-flexo-press.webp", 2240, 1260, true),
  S3: slot("/landing/real/s3-fan-blanks.webp", 2240, 1260, true),
  S4: slot("/landing/real/s4-cup-machine.webp", 2240, 1260, true),
  S5: slot("/landing/real/s5-packing-topdown.webp", 2240, 1260, true),
  S6: slot("/landing/real/s6-aisle.webp", 2240, 1260, true),
  S7: slot("/landing/real/s7-racks-topdown.webp", 2240, 1260, true),
  S8A: slot("/landing/real/s8a-aerial-roof.webp", 2240, 1260, true),
  S8B: slot("/landing/real/s8b-aerial-topdown.webp", 2240, 1260, true),
  S9: slot("/landing/real/s9-staging.webp", 2240, 1260, true),
  S10: slot("/landing/real/s10-loading-truck.webp", 2240, 1260, true),
  C1: slot("/landing/cut/c1-cup-front.webp", 1600, 2000, true),
  T1: slot("/landing/cut/t1-truck-side.webp", 2800, 1400, true),
  F1: slot("/landing/cut/f1-swatches.webp", 1200, 675, true),
  F3: slot("/landing/cut/f3-ink-tins.webp", 1200, 825, true),
  F5: slot("/landing/cut/f5-bollard.webp", 675, 1350, true),
  D1: slot("/landing/docs/d1-quote.webp", 900, 1273, true),
  D2: slot("/landing/docs/d2-contract.webp", 900, 1273, true),
  D3: slot("/landing/docs/d3-delivery-note.webp", 900, 1273, true),
  D4: slot("/landing/docs/d4-einvoice.webp", 900, 1273, true),
} as const satisfies Record<string, LandingAsset>;

export type LandingAssetId = keyof typeof LANDING_ASSETS;

/**
 * Where the print goes on a picture, in shares of that picture's width and height. They describe the photographs as
 * ANH-CAN-TAO.md orders them; a supplied picture that differs is corrected here, nowhere else.
 */
export const PRINT_ZONES = {
  /**
   * C1: the cup's printable wall - its half-widths at the top and the bottom of the band, measured on the cut-out,
   * and how far its middle bows. The lens stood a third of the way down the cup: the band's foot bows down, its top
   * a little up. Its height gives the flat piece the 12 oz template's own proportions (269.39 x 117.43 mm).
   */
  cup: {
    centre: 0.4955,
    top: 0.175,
    bottom: 0.845,
    halfTop: 0.3705,
    halfBottom: 0.2735,
    bow: 0.021,
    rise: -0.007,
  },
  /** P9: the blank label on the carton the scanner points at - its four corners, clockwise from the top left. */
  carton: [
    [0.38846, 0.3202],
    [0.5308, 0.3369],
    [0.5305, 0.55],
    [0.38846, 0.5733],
  ],
  /** P8: the blank sheet on the desk, seen from straight above. */
  sheet: { left: 0.3136, top: 0.0565, width: 0.37, height: 0.8918 },
  /** P7: where the print lies on the proof sheet - its four corners, clockwise from the top left. */
  proof: [
    [0.0416, 0.3083],
    [0.3711, 0.2599],
    [0.4559, 0.5435],
    [0.1427, 0.696],
  ],
  /** T1: the flat side of the cargo box. */
  truck: { left: 0.285, top: 0.145, width: 0.635, height: 0.455 },
} as const;
