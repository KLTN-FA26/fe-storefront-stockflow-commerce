import {
  clamp,
  type Drawing,
  FLAT,
  grain,
  grainAt,
  placesAcross,
  type Plate,
  type Rgb,
  ROWS,
  type View,
} from "./ink";
import { rowsOf } from "./orange";

/** The paper left bare between two flat inks, in the picture's units. */
const GAP = 1.9;

/** The order of the discs under the picture (ink.ts). */
const ORDER: readonly Rgb[] = [FLAT.amber, FLAT.orange, FLAT.leaf, FLAT.green];

/**
 * Flat inks side by side: the rubber drum carries all of them at once, so none may lie on another. `inks`: the first so
 * many of them.
 */
export function* drawFlats(plate: Plate, view: View, inks: number): Drawing {
  const { width, height, data } = plate;
  const { scale } = view;
  const xs = placesAcross(plate, view);
  const rowAt = rowsOf(xs);
  const uneven = grain();
  const laid = new Set(ORDER.slice(0, inks));
  for (let line = 0; line < height; line += 1) {
    const { light, dark, stem, body, shade } = rowAt(view.y + (line + 0.5) / scale);
    for (let i = 0; i < width; i += 1) {
      const green = Math.max(stem[i]!, dark[i]! - GAP / 2);
      const leaf = Math.min(light[i]!, -stem[i]!) - GAP / 2;
      const peel = Math.min(body[i]!, -Math.max(light[i]!, dark[i]!, stem[i]!)) - GAP / 2;
      const beyond = shade[i]!;
      let ink: Rgb = FLAT.green;
      let inside = green;
      if (leaf > inside) [ink, inside] = [FLAT.leaf, leaf];
      const amber = Math.min(peel, -beyond - GAP / 4);
      if (amber > inside) [ink, inside] = [FLAT.amber, amber];
      const orange = Math.min(peel, beyond - GAP / 4);
      if (orange > inside) [ink, inside] = [FLAT.orange, orange];
      const lies = laid.has(ink)
        ? clamp(0.5 + inside * scale) * (0.985 + 0.05 * uneven[grainAt(line, i)]!)
        : 0;
      const at = (line * width + i) * 4;
      for (let k = 0; k < 3; k += 1) data[at + k] = 255 - lies * (255 - ink[k]!);
      data[at + 3] = 255;
    }
    if (line % ROWS === ROWS - 1) yield;
  }
}

/** The mesh a film of ink is pressed through: how far apart its threads are, how they are turned, how they pull at an edge. */
const MESH = { pitch: 7.6, turned: 0.39, pull: 1.1 } as const;
/** How far in from its edge the film has its full thickness. */
const SLOPE = 2.8;

/**
 * One thick film of ink a colour: its edge follows the threads of the mesh, catches the light and throws a little
 * shade. `inks`: the brick alone, or the green too.
 */
export function* drawFilm(plate: Plate, view: View, inks: number): Drawing {
  const { width, height, data } = plate;
  const { scale } = view;
  const xs = placesAcross(plate, view);
  const rowAt = rowsOf(xs);
  const uneven = grain();
  const [c, s] = [Math.cos(MESH.turned), Math.sin(MESH.turned)].map(
    (x) => (x * 2 * Math.PI) / MESH.pitch,
  ) as [number, number];
  // Where the green and the brick end, and the weave: the light on them asks for the rows above and below too.
  const [greens, bricks, weaves] = [0, 1, 2].map(() => new Float32Array(width * height)) as [
    Float32Array,
    Float32Array,
    Float32Array,
  ];
  for (let line = 0; line < height; line += 1) {
    const y = view.y + (line + 0.5) / scale;
    const { light, dark, stem, body } = rowAt(y);
    for (let i = 0; i < width; i += 1) {
      const at = line * width + i;
      const weave = Math.sin(c * xs[i]! + s * y) * Math.sin(c * y - s * xs[i]!);
      const pull = MESH.pull * weave;
      const green = Math.max(Math.min(light[i]!, -stem[i]!) - 1.4, dark[i]! - 1.4, stem[i]!) + pull;
      weaves[at] = weave;
      greens[at] = inks > 1 ? green : -SLOPE;
      bricks[at] = Math.min(body[i]! + pull, 1.3 - green);
    }
    if (line % ROWS === ROWS - 1) yield;
  }
  const step = Math.max(1, Math.round(0.9 * scale));
  const thick = (line: number, i: number) => {
    const at =
      Math.max(0, Math.min(height - 1, line)) * width + Math.max(0, Math.min(width - 1, i));
    return clamp(0.5 + Math.max(greens[at]!, bricks[at]!) / SLOPE);
  };
  for (let line = 0; line < height; line += 1) {
    for (let i = 0; i < width; i += 1) {
      const from = line * width + i;
      const [green, brick] = [
        clamp(0.5 + greens[from]! * scale),
        clamp(0.5 + bricks[from]! * scale),
      ];
      const slope = thick(line - step, i - step) - thick(line + step, i + step);
      const bare = 1 - Math.max(green, brick);
      const shade = 1 - 0.2 * clamp(slope) * bare;
      const relief =
        1 +
        (1 - bare) * (-0.14 * slope + 0.018 * weaves[from]! + 0.035 * uneven[grainAt(line, i)]!);
      for (let k = 0; k < 3; k += 1) {
        const under = 255 * shade * (1 - brick) + FLAT.brick[k]! * brick;
        data[from * 4 + k] = (under * (1 - green) + FLAT.green[k]! * green) * relief;
      }
      data[from * 4 + 3] = 255;
    }
    if (line % ROWS === ROWS - 1) yield;
  }
}
