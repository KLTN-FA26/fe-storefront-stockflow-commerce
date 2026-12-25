import {
  distance,
  eachNeighbour,
  isCut,
  KEPT,
  REMOVED,
  SHADED,
  type PixelImage,
  type RemovalOptions,
  type Rgb,
} from "./cutout-pixels";
import { isShade, onAllSides, stretchOf } from "./grey-shape";

/** A shadow fades this little over a stretch of 1/300 of the image; the edge of a flat shape steps by more. */
const SOFT_STEP = 24;

/**
 * Marks the subject's soft shadow `SHADED`, from the removed ground inwards, and answers how many pixels it is, and how
 * many more the subject encloses (marked too when `inside` is on). A shadow is the ground darkened, fading with no step
 * in it. Not for an image with grey shapes (`hasGreyShape`): where the shadow is as dark as one, the two run together.
 */
export function takeShadow(
  image: PixelImage,
  state: Uint8Array,
  queue: Int32Array,
  { colour, strength, inside }: RemovalOptions,
): { taken: number; enclosed: number } {
  const { data, width } = image;
  const total = state.length;
  const stretch = stretchOf(image);
  const step = Math.min(SOFT_STEP, strength);
  const differ = (i: number, n: number) => {
    const [p, q] = [i * 4, n * 4];
    return Math.max(
      Math.abs((data[p] ?? 0) - (data[q] ?? 0)),
      Math.abs((data[p + 1] ?? 0) - (data[q + 1] ?? 0)),
      Math.abs((data[p + 2] ?? 0) - (data[q + 2] ?? 0)),
    );
  };
  const isGrey = (i: number) => isShade(image, i, colour);
  const isShadow = (i: number) =>
    isGrey(i) && onAllSides(i, stretch, image, (n) => differ(i, n) <= step);

  let tail = 0;
  const take = (i: number) => {
    state[i] = SHADED;
    queue[tail++] = i;
  };
  const reach = (i: number) => {
    if (state[i] === KEPT && isShadow(i)) take(i);
  };
  for (let i = 0; i < total; i++) {
    if (state[i] === REMOVED) eachNeighbour(i, width, total, reach);
  }
  for (let head = 0; head < tail; head++) eachNeighbour(queue[head]!, width, total, reach);
  let enclosed = 0;
  // Only a subject that throws a shadow has one inside it.
  for (let i = 0; tail > 0 && i < total; i++) {
    if (state[i] !== KEPT || distance(data, i, colour) <= strength || !isShadow(i)) continue;
    if (inside) take(i);
    else enclosed++;
  }

  // Within a stretch of the subject the shadow looks like a step: there it is what keeps the shade it had just before.
  let front: (readonly [number, number])[] = [];
  for (let head = 0; head < tail; head++) {
    const i = queue[head]!;
    let last = false;
    eachNeighbour(i, width, total, (n) => {
      last ||= state[n] === KEPT;
    });
    if (last) front.push([i, i]);
  }
  for (let k = 0; k <= stretch && front.length > 0; k++) {
    const next: (readonly [number, number])[] = [];
    for (const [i, from] of front) {
      eachNeighbour(i, width, total, (n) => {
        if (state[n] !== KEPT || differ(n, from) > step || !isGrey(n)) return;
        take(n);
        next.push([n, from]);
      });
    }
    front = next;
  }
  return { taken: tail, enclosed };
}

/** The ground's colour beside pixel `i` within `reach`: darker than `colour` where the shadow lay on it. */
export function groundBeside(
  { data, width, height }: PixelImage,
  state: Uint8Array,
  i: number,
  reach: number,
  colour: Rgb,
): Rgb {
  const x = i % width;
  const y = (i - x) / width;
  let nearest = Infinity;
  let found = -1;
  for (let ny = Math.max(0, y - reach); ny <= Math.min(height - 1, y + reach); ny++) {
    for (let nx = Math.max(0, x - reach); nx <= Math.min(width - 1, x + reach); nx++) {
      const n = ny * width + nx;
      const away = (nx - x) ** 2 + (ny - y) ** 2;
      if (isCut(state[n]!) && away < nearest) [nearest, found] = [away, n];
    }
  }
  if (found < 0 || state[found] !== SHADED) return colour;
  return [data[found * 4] ?? 0, data[found * 4 + 1] ?? 0, data[found * 4 + 2] ?? 0];
}
