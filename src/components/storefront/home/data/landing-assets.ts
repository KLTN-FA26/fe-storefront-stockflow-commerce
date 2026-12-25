/**
 * The image slots of the home page (list and prompts: ANH-CAN-TAO.md). A slot whose file is not supplied yet
 * (`ready: false`) shows a stand-in; dropping the file at `src` and setting `ready: true` is all it takes to show it.
 * P are the photographs behind the opening screen and the stages, S the places the camera passes and stops at between
 * them (the plant and the warehouse, checked against the real process: QUY-TRINH-THAT.md), C and T the cut-outs laid
 * over them, A1 the products.
 */

interface LandingAsset {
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
  "A1-7": slot("/landing/A1-7.webp", 1200, 1500, true),
  "A1-8": slot("/landing/A1-8.webp", 1200, 1500, true),
  P0: slot("/landing/plates/p0-counter.webp", 2880, 1620, true),
  // The photograph p1-design-desk.webp with its monitor asleep (scripts/dim-monitor.py).
  P1: slot("/landing/plates/p1-desk-asleep.webp", 2880, 1620, true),
  P5: slot("/landing/plates/p5-dock-dusk.webp", 2880, 1620, true),
  // Drawn wider and finer than the photograph p8-desk-sheet.webp (scripts/widen-desk.py).
  P8: slot("/landing/plates/p8-desk-wide.webp", 4025, 2265, true),
  P10: slot("/landing/plates/p10-floor-dusk.webp", 2880, 1620, true),
  // Drawn further to the left and below than the photograph s3-fan-blanks.webp goes (scripts/extend-blanks.py).
  S3: slot("/landing/real/s3-round.webp", 2867, 1361, true),
  S6: slot("/landing/real/s6-aisle.webp", 2240, 1260, true),
  C1: slot("/landing/cut/c1-cup-front.webp", 1600, 2000, true),
  // The same in the light of the rooms (scripts/light-cup.py).
  C2: slot("/landing/cut/c2-cup-lit.webp", 1200, 1500, true),
} as const satisfies Record<string, LandingAsset>;

export type LandingAssetId = keyof typeof LANDING_ASSETS;

/**
 * Where the print goes on a picture, in shares of that picture's width and height. They describe the photographs as
 * ANH-CAN-TAO.md orders them; a supplied picture that differs is corrected here, nowhere else.
 */
export const PRINT_ZONES = {
  /**
   * C1: the cup's wall from 6 mm under the lip down to its foot - its half-widths at the top and the bottom, measured
   * on the cut-out, where its middle is at either end (the cup leans a hair on its photograph), and how far it bows.
   * The lens stood a third of the way down the cup: the foot bows down, the top a little up. The print keeps clear of
   * the last 8 mm, which the die line leaves bare.
   */
  cup: {
    centre: 0.4989,
    footCentre: 0.492,
    top: 0.1505,
    bottom: 0.9052,
    halfTop: 0.3727,
    halfBottom: 0.2645,
    bow: 0.0185,
    rise: -0.0078,
  },
  /** The blank sheet on the desk, seen from straight above, on the photograph as it was taken. */
  sheet: { left: 0.3136, top: 0.0565, width: 0.37, height: 0.8918 },
} as const;
