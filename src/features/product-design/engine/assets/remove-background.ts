import { clearEdge } from "./cutout-edge";
import {
  borderOf,
  distance,
  eachNeighbour,
  isCut,
  KEPT,
  noiseOf,
  PAINTED_ALPHA,
  REMOVED,
  type PixelImage,
  type RemovalOptions,
} from "./cutout-pixels";
import { takeShadow } from "./cutout-shadow";

export type Removal = {
  image: PixelImage;
  /** Shares of all pixels: taken out now, still painted, and left in the ground's colour inside the subject. */
  removed: number;
  painted: number;
  enclosed: number;
  /** The share taken out as the subject's shadow. */
  shadow: number;
};

export const MIN_STRENGTH = 5;
export const MAX_STRENGTH = 100;

/** An island smaller than this share of the image, and nearly the ground's colour, is noise. */
const SPECK_SHARE = 0.00002;
const MIN_SPECK_PIXELS = 9;

const NO_SHADOW = { taken: 0, enclosed: 0 };

/** Takes out small islands of nearly the ground's colour: the noise of a photographed or compressed ground. */
function removeSpecks(image: PixelImage, state: Uint8Array, queue: Int32Array, o: RemovalOptions) {
  const { data, width } = image;
  const total = state.length;
  const most = Math.max(MIN_SPECK_PIXELS, total * SPECK_SHARE);
  const seen = new Uint8Array(total);
  for (let start = 0; start < total; start++) {
    if (state[start] !== KEPT || seen[start]) continue;
    let tail = 0;
    let farthest = 0;
    queue[tail++] = start;
    seen[start] = 1;
    for (let head = 0; head < tail; head++) {
      const i = queue[head]!;
      farthest = Math.max(farthest, distance(data, i, o.colour));
      eachNeighbour(i, width, total, (next) => {
        if (state[next] !== KEPT || seen[next]) return;
        seen[next] = 1;
        queue[tail++] = next;
      });
    }
    if (tail >= most || farthest > noiseOf(o)) continue;
    for (let k = 0; k < tail; k++) state[queue[k]!] = REMOVED;
  }
}

/**
 * `image` without its plain ground: what the ground's colour reaches from the border inwards turns see-through, and
 * the edge of what is left loses the ground blended into it. The size stays, so the subject stays where it was.
 */
export function removeGround(image: PixelImage, options: RemovalOptions): Removal {
  const { data, width, height } = image;
  const total = width * height;
  const state = new Uint8Array(total);
  const queue = new Int32Array(total);
  const clear = (i: number) => (data[i * 4 + 3] ?? 0) < PAINTED_ALPHA;
  const isGround = (i: number) => clear(i) || distance(data, i, options.colour) <= options.strength;

  let tail = 0;
  const reach = (i: number) => {
    if (state[i] !== KEPT || !isGround(i)) return;
    state[i] = REMOVED;
    queue[tail++] = i;
  };
  for (const i of borderOf(image)) reach(i);
  for (let head = 0; head < tail; head++) eachNeighbour(queue[head]!, width, total, reach);

  let enclosed = 0;
  for (let i = 0; i < total; i++) {
    if (state[i] !== KEPT || clear(i) || !isGround(i)) continue;
    if (options.inside) state[i] = REMOVED;
    else enclosed++;
  }
  const shadow = options.shadow ? takeShadow(image, state, queue, options) : NO_SHADOW;
  removeSpecks(image, state, queue, options);

  const out = new Uint8ClampedArray(data);
  let removed = 0;
  let painted = 0;
  for (let i = 0; i < total; i++) {
    if (isCut(state[i]!)) {
      if (!clear(i)) removed++;
      out.fill(0, i * 4, i * 4 + 4);
    } else if (!clear(i)) painted++;
  }
  clearEdge(image, out, state, options);
  return {
    image: { data: out, width, height },
    removed: removed / total,
    painted: painted / total,
    enclosed: (enclosed + shadow.enclosed) / total,
    shadow: shadow.taken / total,
  };
}
