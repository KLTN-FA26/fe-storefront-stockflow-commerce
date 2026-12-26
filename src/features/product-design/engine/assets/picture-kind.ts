import { PAINTED_ALPHA, type PixelImage } from "./cutout-pixels";
import { lightOf } from "./tone-map";

/** What a picture says about itself, for the setting it starts with in one ink. */
export type PictureKind = {
  /** Shades run into one another: a photograph, not a drawing in flat colours. */
  photo: boolean;
  /** Its light places are what it shows: a white logo on a dark ground. */
  light: boolean;
};

const COLOUR_BITS = 4;
/** Pixels this alike lie in one colour or shade; the rest are edges, which say nothing about the kind of picture. */
const EVEN = 12;
/** The commonest colour is taken for the ground; the next ones are what a drawing is drawn in. */
const DRAWN_IN = 7;
const DRAWING_SHARE = 0.62;
/** Of the border, how much must be dark for the picture to stand on a dark ground. */
const DARK_BORDER = 0.75;
const DARK = 0.42;

/** Reads what kind of picture it is, on a small copy: a glance, not a measure. */
export function readPicture({ data, width, height }: PixelImage): PictureKind {
  const counts = new Map<number, number>();
  let painted = 0;
  const even = (p: number, q: number) => {
    if ((data[q + 3] ?? 0) < PAINTED_ALPHA) return false;
    for (let c = 0; c < 3; c++)
      if (Math.abs((data[p + c] ?? 0) - (data[q + c] ?? 0)) > EVEN) return false;
    return true;
  };
  for (let y = 0; y < height - 1; y++) {
    for (let x = 0; x < width - 1; x++) {
      const p = (y * width + x) * 4;
      if ((data[p + 3] ?? 0) < PAINTED_ALPHA) continue;
      if (!even(p, p + 4) || !even(p, p + width * 4)) continue;
      painted++;
      let key = 0;
      for (let c = 0; c < 3; c++) {
        key = (key << COLOUR_BITS) | ((data[p + c] ?? 0) >> (8 - COLOUR_BITS));
      }
      counts.set(key, (counts.get(key) ?? 0) + 1);
    }
  }
  const [ground = 0, ...rest] = [...counts.values()].sort((a, b) => b - a);
  const drawn = rest.slice(0, DRAWN_IN).reduce((sum, count) => sum + count, 0);
  const left = painted - ground;
  const photo = left > 0.02 * painted && drawn < DRAWING_SHARE * left;

  let border = 0;
  let dark = 0;
  const look = (x: number, y: number) => {
    const p = (y * width + x) * 4;
    border++;
    if ((data[p + 3] ?? 0) >= PAINTED_ALPHA && lightOf(data, p) < DARK) dark++;
  };
  for (let x = 0; x < width; x++) {
    look(x, 0);
    look(x, height - 1);
  }
  for (let y = 1; y < height - 1; y++) {
    look(0, y);
    look(width - 1, y);
  }
  return { photo, light: !photo && left > 0.005 * painted && dark > DARK_BORDER * border };
}
