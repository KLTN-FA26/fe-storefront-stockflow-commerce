/** The joints from the wrist to a fingertip, for each of the four fingers. */
const CHAINS = [5, 9, 13, 17].map((root) => [0, root, root + 1, root + 2, root + 3]);

/**
 * How far the four fingertips are from the wrist against how far they could be: 1 for a hand held out flat, about 0.6 for one
 * that grips a cup or hangs a bag on its fingers, which may be straight then but stand off the palm. It is taken from the
 * tracker's own shape, where it is the same whether the palm is thought to look up or down.
 */
export function opennessOf(shape: Float32Array): number {
  const far = (a: number, b: number) =>
    Math.hypot(
      shape[3 * a]! - shape[3 * b]!,
      shape[3 * a + 1]! - shape[3 * b + 1]!,
      shape[3 * a + 2]! - shape[3 * b + 2]!,
    );
  const shares = CHAINS.map((chain) => {
    const along = chain.slice(1).reduce((sum, joint, i) => sum + far(chain[i]!, joint), 0);
    return far(chain[0]!, chain[4]!) / along;
  });
  return shares.reduce((sum, one) => sum + one, 0) / shares.length;
}

/** How open a hand must be to count as held out flat, and how closed to count as closing again. */
const OPEN = 0.9;
const CLOSED = 0.82;
/** From here on a hand holds nothing any more between its fingers, and only from here on it does again: a wide bottle takes 0.83. */
const LETS_GO = 0.87;
const GRASPS = 0.8;
/** For how long, seconds, a hand must look so before it is believed. */
const OPENS = 0.05;
const CLOSES = 0.3;

/**
 * Whether the hand is held out flat. A hand that is moved quickly looks half closed for a few pictures, and what stands on
 * it must not tip over for that: so it counts how long, and how clearly, the hand looks other than it did.
 */
export class OpenHand {
  flat = false;
  /** Whether its fingers are bent enough to hold a thing between them. */
  grasps = false;
  private open = 0;
  private doubt = 0;

  see(shape: Float32Array, dt: number, first: boolean) {
    this.open += (opennessOf(shape) - this.open) * (first ? 1 : 1 - Math.exp(-dt / 0.1));
    this.grasps = this.open < (this.grasps && !first ? LETS_GO : GRASPS);
    if (first) {
      this.flat = this.open > OPEN;
      this.doubt = 0;
      return;
    }
    const clear = this.flat ? (CLOSED - this.open) / 0.08 : (this.open - OPEN) / 0.02;
    this.doubt = Math.max(0, this.doubt + dt * Math.min(Math.max(clear, -2), this.flat ? 1.6 : 1));
    if (this.doubt < (this.flat ? CLOSES : OPENS)) return;
    this.flat = !this.flat;
    this.doubt = 0;
  }
}
