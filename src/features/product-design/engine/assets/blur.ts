/** One pass of a running mean over `2 r + 1` px along the rows; past the edge the edge itself counts. */
function meanRows(from: Float32Array, to: Float32Array, width: number, height: number, r: number) {
  const span = 2 * r + 1;
  for (let y = 0; y < height; y++) {
    const row = y * width;
    const last = row + width - 1;
    let sum = from[row]! * (r + 1);
    for (let x = 1; x <= r; x++) sum += from[Math.min(row + x, last)]!;
    for (let x = 0; x < width; x++) {
      to[row + x] = sum / span;
      sum += from[Math.min(row + x + r + 1, last)]! - from[Math.max(row + x - r, row)]!;
    }
  }
}

/** The same down the columns, a row at a time so that memory is read in order. */
function meanColumns(
  from: Float32Array,
  to: Float32Array,
  width: number,
  height: number,
  r: number,
) {
  const span = 2 * r + 1;
  const last = (height - 1) * width;
  const sums = new Float64Array(width);
  for (let k = -r; k <= r; k++) {
    const row = Math.min(Math.max(k, 0) * width, last);
    for (let x = 0; x < width; x++) sums[x]! += from[row + x]!;
  }
  for (let y = 0; y < height; y++) {
    const row = y * width;
    const enters = Math.min((y + r + 1) * width, last);
    const leaves = Math.max((y - r) * width, 0);
    for (let x = 0; x < width; x++) {
      to[row + x] = sums[x]! / span;
      sums[x]! += from[enters + x]! - from[leaves + x]!;
    }
  }
}

/** The radii of three running means that together blur as a Gaussian of `sigma` px does. */
function radii(sigma: number): number[] {
  const passes = 3;
  const ideal = Math.sqrt((12 * sigma * sigma) / passes + 1);
  const under = Math.max(1, 2 * Math.floor((ideal - 1) / 2) + 1);
  const narrow = Math.round(
    (12 * sigma * sigma - passes * under * under - 4 * passes * under - 3 * passes) /
      (-4 * under - 4),
  );
  return Array.from({ length: passes }, (_, i) => (i < narrow ? under : under + 2)).map(
    (size) => (size - 1) / 2,
  );
}

/** `values` blurred, into a new array; stops between passes so that the page can answer in between. */
export function* blurred(
  values: Float32Array,
  width: number,
  height: number,
  sigma: number,
): Generator<void, Float32Array> {
  const rows = new Float32Array(values.length);
  const out = values.slice();
  for (const r of radii(sigma)) {
    if (r === 0) continue;
    meanRows(out, rows, width, height, r);
    yield;
    meanColumns(rows, out, width, height, r);
    yield;
  }
  return out;
}
