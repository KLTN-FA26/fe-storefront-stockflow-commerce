/**
 * A stroke of ink as a brush leaves it: it is pressed wider on the way down and lifted a little where it turns. Points
 * and widths go in, the outline comes out as one path to be filled.
 */

/** A place the brush passes, and how wide it is pressed there. */
export type Press = readonly [x: number, y: number, wide: number];

/** How far apart the places on the finished line lie, in the drawing's unit. */
const STEP = 0.8;
/** How often a hand evens out the way from point to point. */
const EASES = 5;

const add = (a: Press, b: Press, share: number): Press => [
  a[0] + (b[0] - a[0]) * share,
  a[1] + (b[1] - a[1]) * share,
  a[2] + (b[2] - a[2]) * share,
];
const apart = (a: Press, b: Press) => Math.hypot(b[0] - a[0], b[1] - a[1]);

/** The middle of the stroke, smooth through `points`: a centripetal Catmull-Rom line, which never loops. */
export function middleOf(points: readonly Press[]): Press[] {
  const last = points.length - 1;
  const at = (i: number): Press => {
    if (i < 0) return add(points[1]!, points[0]!, 2);
    if (i > last) return add(points[last - 1]!, points[last]!, 2);
    return points[i]!;
  };
  const line: Press[] = [];
  for (let i = 0; i < last; i += 1) {
    const [a, b, c, d] = [at(i - 1), at(i), at(i + 1), at(i + 2)];
    const [ab, bc, cd] = [apart(a, b), apart(b, c), apart(c, d)].map((far) =>
      Math.sqrt(Math.max(far, 1e-6)),
    ) as [number, number, number];
    const many = Math.max(2, Math.ceil(apart(b, c) / STEP));
    for (let k = 0; k < many; k += 1) {
      const t = (k / many) * bc;
      const [ab1, bc1, cd1] = [add(a, b, 1 + t / ab), add(b, c, t / bc), add(c, d, (t - bc) / cd)];
      const [first, second] = [add(ab1, bc1, (ab + t) / (ab + bc)), add(bc1, cd1, t / (bc + cd))];
      line.push(add(first, second, t / bc));
    }
  }
  line.push(points[last]!);
  for (let pass = 0; pass < EASES; pass += 1)
    for (let i = 1; i < line.length - 1; i += 1)
      line[i] = add(line[i]!, add(line[i - 1]!, line[i + 1]!, 0.5), 0.5);
  return line;
}

/** Without the places on a straight stretch, which add nothing to its outline. */
function sparse(line: readonly Press[]): Press[] {
  const leaning = (a: Press, b: Press) => Math.atan2(b[1] - a[1], b[0] - a[0]);
  const kept = [line[0]!];
  let lean = leaning(line[0]!, line[1]!);
  for (let i = 1; i < line.length - 1; i += 1) {
    const [here, next] = [line[i]!, leaning(line[i]!, line[i + 1]!)];
    const turned = Math.abs(((next - lean + 3 * Math.PI) % (2 * Math.PI)) - Math.PI);
    if (turned < 0.05 && Math.abs(here[2] - kept.at(-1)![2]) < 0.03) continue;
    kept.push(here);
    lean = next;
  }
  return [...kept, line.at(-1)!];
}

const pair = (x: number, y: number) => `${+x.toFixed(2)} ${+y.toFixed(2)}`;

/** One edge of it: `side` is 1 or -1. Curves from the middle of one stretch to the middle of the next. */
function edgeOf(line: readonly Press[], side: number): string {
  const points = line.map(([x, y, wide], i) => {
    const [a, b] = [line[Math.max(0, i - 1)]!, line[Math.min(line.length - 1, i + 1)]!];
    const off = (side * wide) / 2 / (apart(a, b) || 1);
    return [x - off * (b[1] - a[1]), y + off * (b[0] - a[0])] as const;
  });
  if (side > 0) points.reverse();
  const curves = points.slice(1, -1).map(([x, y], i) => {
    const [nextX, nextY] = points[i + 2]!;
    return `Q${pair(x, y)} ${pair((x + nextX) / 2, (y + nextY) / 2)}`;
  });
  return `${pair(...points[0]!)}${curves.join("")}L${pair(...points[points.length - 1]!)}`;
}

/** The outline of the stroke along `line`. */
export function outlineOf(line: readonly Press[]): string {
  const few = sparse(line);
  return `M${edgeOf(few, -1)}L${edgeOf(few, 1)}Z`;
}

/** The stretch of a stroke that goes down from one height to another; heights are counted from the first. */
export function stretchOf(line: readonly Press[], from: number, to: number): string {
  // A little over at both ends, so that two windows never show a gap between their pieces.
  const over = 1;
  const first = line.findIndex(([, y]) => y > from - over);
  const last = line.findLastIndex(([, y]) => y < to + over);
  const piece = line.slice(Math.max(0, first - 1), last + 2);
  return outlineOf(piece.map(([x, y, wide]) => [x, y - from, wide]));
}

/** Where on its last half width a brush that is lifted still touches the paper, and how wide: a round end. */
const LIFTED = [0, 0.03, 0.12, 0.28, 0.5, 0.76].map(
  (share) => [share / 2, Math.sqrt(1 - (1 - share) ** 2)] as const,
);

/** The place on a stroke that goes down at which it reaches a height. */
function placeAt(line: readonly Press[], height: number): Press {
  const next = Math.max(
    1,
    line.findIndex(([, y]) => y > height),
  );
  const [a, b] = [line[next - 1]!, line[next]!];
  return add(a, b, (height - a[1]) / (b[1] - a[1]));
}

/** The brush set down at one height and lifted at another; without a height it is on the paper there already. */
export function dabOf(line: readonly Press[], from?: number, to?: number): string {
  const end = (height: number, way: 1 | -1) => {
    const [, , wide] = placeAt(line, height);
    return LIFTED.map(([off, share]): Press => {
      const [x, y] = placeAt(line, height + way * off * wide);
      return [x, y, wide * share];
    });
  };
  const top = from === undefined ? [] : end(from, 1);
  const foot = to === undefined ? [] : end(to, -1).reverse();
  const [first, last] = [top.at(-1)?.[1] ?? -Infinity, foot[0]?.[1] ?? Infinity];
  return outlineOf([...top, ...line.filter(([, y]) => y > first && y < last), ...foot]);
}
