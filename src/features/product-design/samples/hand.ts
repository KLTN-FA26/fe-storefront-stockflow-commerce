import { newShapeElement } from "../engine/document/library";
import type { DesignElement } from "../engine/document/schema";
import type { PrintSurface } from "../engine/surfaces";
import type { Art } from "./art";
import { coloursOf, type Palette } from "./palettes";
import type { SampleSetting, SampleWords } from "./pieces";
import type { Sample } from "./samples";

// What putting any piece of a sample on a face takes.

/** One sample in one palette with one customer's words. */
export type Laying = {
  sample: Sample;
  words: SampleWords;
  palette: Palette;
  setting: SampleSetting;
};
/** The smallest and the largest a text of a design may be, in points. */
export const LEAST_PT = 6;
export const MOST_PT = 200;
/** The smallest letters the print method prints, in points. */
export const leastPt = ({ option }: SampleSetting) => Math.max(LEAST_PT, option?.minTextPt ?? 0);

export type Hand = Laying & { surface: PrintSurface };
export type Spot = { u: number; v: number };
export const upright = (at: Spot) => ({ ...at, rotationDeg: 0, scale: 1 });

/** On a cup's wall everything goes round it. */
export const bentOn = ({ kind }: PrintSurface) =>
  kind === "sector" ? ({ wrap: true } as const) : {};

export function shapeOf(
  { setting: { art, newId }, surface, palette }: Hand,
  { key, inks }: Art,
  widthMm: number,
  at: Spot,
): DesignElement[] {
  const drawn = art.get(key);
  if (!drawn) return [];
  const { drawing } = drawn;
  const placement = upright(at);
  return [
    newShapeElement({
      id: newId(),
      drawingKey: key,
      drawing,
      colors: coloursOf(inks, palette),
      widthMm,
      placement,
      ...bentOn(surface),
    }),
  ];
}
