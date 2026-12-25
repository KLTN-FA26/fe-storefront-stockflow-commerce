/**
 * Which triangles of a closed thing can be seen at all: it is drawn from many sides, evenly spread around it, each time onto a
 * sheet that remembers the nearest triangle of every pixel. For `pack-truck.mjs`.
 */
const SIDES = 400;
const SHEET = 2000;
/** Half of what the sheet shows, for a thing that fits into -1…1 and is longer than high. */
const REACH = 1.12;

const cross = (a, b) => [
  a[1] * b[2] - a[2] * b[1],
  a[2] * b[0] - a[0] * b[2],
  a[0] * b[1] - a[1] * b[0],
];
const unit = (v) => v.map((value) => value / Math.hypot(...v));

export function seenTriangles(position, indices) {
  const seen = new Uint8Array(indices.length / 3);
  const depth = new Float32Array(SHEET * SHEET);
  const nearest = new Int32Array(SHEET * SHEET);
  const flat = new Float32Array(position.length);
  for (let side = 0; side < SIDES; side += 1) {
    const height = 1 - (2 * (side + 0.5)) / SIDES;
    const round = Math.sqrt(1 - height * height);
    const angle = side * Math.PI * (3 - Math.sqrt(5));
    const towards = [round * Math.cos(angle), height, round * Math.sin(angle)];
    const right = unit(cross(Math.abs(height) > 0.95 ? [1, 0, 0] : [0, 1, 0], towards));
    const scale = SHEET / 2 / REACH;
    along(right, 0, scale, SHEET / 2);
    along(cross(towards, right), 1, scale, SHEET / 2);
    along(towards, 2, 1, 0);
    depth.fill(-Infinity);
    nearest.fill(-1);
    for (let i = 0; i < indices.length; i += 3)
      draw(i / 3, indices[i] * 3, indices[i + 1] * 3, indices[i + 2] * 3);
    for (const triangle of nearest) if (triangle >= 0) seen[triangle] = 1;
  }
  return seen;

  function along([x, y, z], into, scale, from) {
    for (let i = 0; i < position.length; i += 3)
      flat[i + into] = from + scale * (position[i] * x + position[i + 1] * y + position[i + 2] * z);
  }

  function draw(triangle, a, b, c) {
    const ax = flat[a];
    const ay = flat[a + 1];
    const bx = flat[b];
    const by = flat[b + 1];
    const cx = flat[c];
    const cy = flat[c + 1];
    const area = (bx - ax) * (cy - ay) - (by - ay) * (cx - ax);
    if (Math.abs(area) < 1e-6) return;
    const top = Math.ceil(Math.min(ay, by, cy) - 0.5);
    const bottom = Math.floor(Math.max(ay, by, cy) - 0.5);
    const left = Math.ceil(Math.min(ax, bx, cx) - 0.5);
    const end = Math.floor(Math.max(ax, bx, cx) - 0.5);
    for (let row = top; row <= bottom; row += 1)
      for (let column = left; column <= end; column += 1) {
        const x = column + 0.5;
        const y = row + 0.5;
        const u = ((bx - x) * (cy - y) - (by - y) * (cx - x)) / area;
        const v = ((cx - x) * (ay - y) - (cy - y) * (ax - x)) / area;
        if (u < 0 || v < 0 || u + v > 1) continue;
        const z = u * flat[a + 2] + v * flat[b + 2] + (1 - u - v) * flat[c + 2];
        const pixel = row * SHEET + column;
        if (z <= depth[pixel]) continue;
        depth[pixel] = z;
        nearest[pixel] = triangle;
      }
  }
}
