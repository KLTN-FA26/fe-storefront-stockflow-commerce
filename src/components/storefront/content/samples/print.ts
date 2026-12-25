import { flow } from "../design/flow";

/** The proof in tenths of its own unit (trial.module.css), and the print on it, between its crop marks. */
export const SHEET = { wide: 240, high: 340 } as const;
const AREA = { left: 26, top: 34, wide: 188, high: 214 } as const;
const [RIGHT, BOTTOM] = [AREA.left + AREA.wide, AREA.top + AREA.high];
/** A millimetre of the cup's front, which is 117.81 of them wide. */
export const MM = AREA.wide / 117.81;

/** A place on the print, by its shares of the way across and down (cup-print/artwork.ts). */
const place = (along: number, down: number) =>
  [AREA.left + along * AREA.wide, AREA.top + down * AREA.high] as const;

export const INKS = flow({ fronts: 1, place });
/** What stands over the hills, 14 mm left of the middle: the star, or the lower sun. */
export const LIGHT_AT = {
  star: place(0.5 - 14 / 117.81, 0.225),
  sun: place(0.5 - 14 / 117.81, 0.27),
} as const;
/** The middle of the name's last line. */
export const NAME_AT = place(0.5, 0.925);

const crop = [AREA.left, RIGHT]
  .flatMap((x, right) =>
    [AREA.top, BOTTOM].map((y, foot) => {
      const [out, off] = [right ? 1 : -1, foot ? 1 : -1];
      return `M${x + 4 * out} ${y}h${9 * out}M${x} ${y + 4 * off}v${9 * off}`;
    }),
  )
  .join("");
/** Where the inks are laid one over the other: a cross in a ring at the middle of three sides. */
const register = [
  [SHEET.wide / 2, 15],
  [12, AREA.top + AREA.high / 2],
  [SHEET.wide - 12, AREA.top + AREA.high / 2],
]
  .map(
    ([x = 0, y = 0]) =>
      `M${x - 6} ${y}h12M${x} ${y - 6}v12M${x - 3.4} ${y}a3.4 3.4 0 1 0 6.8 0a3.4 3.4 0 1 0 -6.8 0`,
  )
  .join("");
export const MARKS = crop + register;

/** The strip a printer reads the inks on: either one from full to a fifth. */
const TONES = [1, 0.8, 0.6, 0.4, 0.2];
const GAP = 1.2;
const PATCH = (AREA.wide + GAP) / (2 * TONES.length);
export const STRIP = [0, 1].map((ink) =>
  TONES.map((tone, i) => ({
    x: AREA.left + (ink * TONES.length + i) * PATCH,
    y: BOTTOM + 16,
    width: PATCH - GAP,
    height: 9,
    fillOpacity: tone,
  })),
);
