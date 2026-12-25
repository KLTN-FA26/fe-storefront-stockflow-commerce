import {
  distance,
  eachNeighbour,
  isCut,
  KEPT,
  noiseOf,
  type PixelImage,
  type RemovalOptions,
} from "./cutout-pixels";
import { groundBeside } from "./cutout-shadow";

/** The blended edge of a subject: 3 px (JPEG's halo in a small image), and one more per 1,000 px of the image. */
const PIXELS_PER_EDGE_PIXEL = 1000;
const MIN_EDGE = 3;
const MAX_EDGE = 6;
/** From this share of the subject's own colour a pixel is the subject. */
const SOLID_BLEND = 0.9;

/** The kept pixels within `edge` steps of a removed one, marked 2, 3… by how far in they are. */
function markEdge(state: Uint8Array, width: number, edge: number): number[] {
  const total = state.length;
  const marked: number[] = [];
  for (let i = 0; i < total; i++) {
    if (state[i] !== KEPT) continue;
    let touches = false;
    eachNeighbour(i, width, total, (next) => {
      touches ||= isCut(state[next]!);
    });
    if (touches) marked.push(i);
  }
  for (const i of marked) state[i] = 2;
  for (let k = 0; k < marked.length; k++) {
    const i = marked[k]!;
    const depth = state[i]!;
    if (depth > edge) continue;
    eachNeighbour(i, width, total, (next) => {
      if (state[next] !== KEPT) return;
      state[next] = depth + 1;
      marked.push(next);
    });
  }
  return marked;
}

/**
 * The subject's own colour beside the edge pixel `i`: the nearest solid pixel's, or on a stroke too thin to have one,
 * the pixel least like the ground. -1 when all round it is ground.
 */
function subjectBeside(
  image: PixelImage,
  state: Uint8Array,
  i: number,
  reach: number,
  { colour, strength }: RemovalOptions,
): number {
  const { data, width, height } = image;
  const x = i % width;
  const y = (i - x) / width;
  let solid = -1;
  let nearest = Infinity;
  let clearest = -1;
  let most = strength;
  for (let ny = Math.max(0, y - reach); ny <= Math.min(height - 1, y + reach); ny++) {
    for (let nx = Math.max(0, x - reach); nx <= Math.min(width - 1, x + reach); nx++) {
      const n = ny * width + nx;
      if (isCut(state[n]!)) continue;
      const off = distance(data, n, colour);
      if (off <= strength) continue;
      if (off > most) [most, clearest] = [off, n];
      const away = (nx - x) ** 2 + (ny - y) ** 2;
      if (state[n] === KEPT && away < nearest) [nearest, solid] = [away, n];
    }
  }
  return solid >= 0 ? solid : clearest;
}

/**
 * Takes the ground's part out of the subject's edge: an edge pixel is a blend of the two, and left as it is it prints
 * as a pale line round the subject. It gets the subject's colour, as see-through as the ground's part was.
 */
export function clearEdge(
  image: PixelImage,
  out: Uint8ClampedArray,
  state: Uint8Array,
  o: RemovalOptions,
) {
  const { data, width, height } = image;
  const longest = Math.max(width, height);
  const edge = Math.min(
    MAX_EDGE,
    Math.max(MIN_EDGE, 2 + Math.round(longest / PIXELS_PER_EDGE_PIXEL)),
  );
  const noise = noiseOf(o);
  for (const i of markEdge(state, width, edge)) {
    const from = subjectBeside(image, state, i, edge + 1, o);
    if (from < 0) continue;
    const ground = o.shadow ? groundBeside(image, state, i, edge, o.colour) : o.colour;
    const [p, s] = [i * 4, from * 4];
    let dot = 0;
    let length = 0;
    for (let c = 0; c < 3; c++) {
      const whole = (data[s + c] ?? 0) - ground[c]!;
      dot += ((data[p + c] ?? 0) - ground[c]!) * whole;
      length += whole * whole;
    }
    // A subject as dark as its shadow there: nothing tells the two apart.
    if (length <= o.strength ** 2) continue;
    const share = Math.min(1, Math.max(0, dot / length));
    if (share >= SOLID_BLEND) continue;
    // Off the line between the two it is a colour of its own (a thin outline), not a blend.
    const own = [0, 1, 2].some((c) => {
      const blend = ground[c]! + share * ((data[s + c] ?? 0) - ground[c]!);
      return Math.abs((data[p + c] ?? 0) - blend) > noise;
    });
    if (own) continue;
    for (let c = 0; c < 3; c++) out[p + c] = data[s + c] ?? 0;
    out[p + 3] = Math.round((data[p + 3] ?? 0) * share);
  }
}
