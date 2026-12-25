/** A run of numbers from 0 to 1 that is the same every time. */
export const runOf = (seed) => () => {
  seed = (seed * 1664525 + 1013904223) >>> 0;
  return seed / 4294967296;
};
export const ease = (from, to, x) => {
  const t = Math.min(1, Math.max(0, (x - from) / (to - from)));
  return t * t * (3 - 2 * t);
};
export const cloud = (() => {
  const next = runOf(7);
  const all = Array.from({ length: 65536 }, () => next());
  const at = (x, y) => all[((x & 255) << 8) | (y & 255)];
  return (x, y) => {
    const [i, j] = [Math.floor(x), Math.floor(y)];
    const [u, v] = [ease(0, 1, x - i), ease(0, 1, y - j)];
    const above = at(i, j) * (1 - u) + at(i + 1, j) * u;
    return above * (1 - v) + (at(i, j + 1) * (1 - u) + at(i + 1, j + 1) * u) * v;
  };
})();
