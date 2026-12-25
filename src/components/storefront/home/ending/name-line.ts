import { emsOf } from "../../ems";

/** A line of capitals as its place on the page sees it, in ems. */
interface NameLine {
  /** From the first letter's ink to the last one's, without the spacing between them. */
  wide: number;
  /** The first letter's own margin, which at the size of a window would set the name in from the column. */
  lead: number;
  /** How far the marks over it stand out of a line as tall as the type: only two of them, one over the other, do. */
  over: number;
}

/** From the letters' usual widths: what a server can say, and a browser that has not got the face yet. */
export const reckoned = (text: string): NameLine => ({
  wide: Math.max(1, emsOf(text) - 0.08),
  lead: 0.04,
  over: 0,
});

/** Where the letters stand in a line as tall as the type, from its top. */
const BASELINE = 0.875;
const SIZE = 200;
let pen: CanvasRenderingContext2D | null | undefined;

/**
 * As the browser sets it. Reckoned widths are up to a hundredth out, for they know no kerning, and that shows over a
 * line drawn exactly as wide as the column.
 */
export function measured(text: string): NameLine {
  if (pen === undefined) {
    pen = document.createElement("canvas").getContext("2d");
    if (pen) pen.font = `600 ${SIZE}px ${getComputedStyle(document.body).fontFamily}`;
  }
  const line = pen?.measureText(text);
  if (!line || line.width === 0) return reckoned(text);
  return {
    wide: Math.max(1, (line.actualBoundingBoxRight + line.actualBoundingBoxLeft) / SIZE),
    lead: -line.actualBoundingBoxLeft / SIZE,
    over: Math.max(0, line.actualBoundingBoxAscent / SIZE - BASELINE),
  };
}
