/** A hand must have been seen for this many pictures before the thing appears in it. */
export const SETTLE = 4;
/**
 * A hand that is still being raised or turned over holds nothing yet: the thing comes once the hand goes slower than this,
 * millimetres a second, or has been one that can hold it for so long, seconds.
 */
const CALM = 260;
const WAITED = 0.6;
/** For so long, seconds, a hand may hold nothing till the thing goes. */
const SLIPS = 0.25;
/** So fast, seconds, a thing comes and goes, and so fast where nothing is there any more to hold it. */
const APPEAR = 0.11;
const FADE = 0.12;
const LEAVES = 0.05;
/** Down to here a thing is still there, and a hand that is found again has it back at once. */
const FAINT = 0.05;

/**
 * How present the thing is in the picture. It comes when a hand has come to rest that can hold it, stays while that hand is
 * only blinked over, and goes softly; what a hand has let go it takes up anew.
 */
export class Presence {
  /** From 0 for nothing to 1. */
  show = 0;
  /** For how many pictures the hand has been seen, and for how long, seconds, the thing has been seen in it. */
  seenFor = 0;
  heldFor = 0;
  /** How fast the hand goes, millimetres a second, and whether it has come to where it holds the thing. */
  private pace = 0;
  private there = false;
  private waited = 0;
  /** For how long, seconds, the hand has been one that holds nothing. */
  private empty = 0;
  /** Whether the hand has left the thing in the air. */
  private left = false;
  /** Whether the thing is on its way out to come again elsewhere, and for how long, seconds, it then stays away. */
  private leaving = false;
  private awaited = 0;

  /** The hand is out of sight; `left` says that it is surely not there any more. */
  lose(left: boolean) {
    this.seenFor = 0;
    this.left = left;
  }

  /** The thing goes, to come again elsewhere in the hand. @returns Whether it is still to be seen where it was. */
  leave(): boolean {
    this.leaving = this.show > FAINT;
    return this.leaving;
  }

  /** The thing is, or stays, where it belongs. */
  stay() {
    this.leaving = false;
  }

  /** It comes in so many seconds. */
  come(seconds: number) {
    this.leaving = false;
    this.show = 0;
    this.awaited = seconds;
  }

  /** Whether the hand has held nothing up to now. */
  get free() {
    return this.empty > 0;
  }

  /**
   * The hand of the next picture.
   * @param way How far it went and turned since the last one, millimetres; nothing for one that was not there.
   * @param slips How clearly it is a hand that cannot hold the thing: 0 for one that can, 1 and more for one that cannot.
   * @param says For how much of the time since the last one, seconds, this picture speaks.
   * @returns Whether the thing is taken up anew.
   */
  see(way: number | undefined, slips: number, dt: number, says = dt): boolean {
    if (way === undefined) {
      this.there = this.show > FAINT;
      this.seenFor = this.there ? SETTLE - 2 : 0;
      this.waited = 0;
      this.pace = 2 * CALM;
      this.empty = slips ? SLIPS : 0;
    } else {
      this.pace += (way / Math.max(dt, 1e-3) - this.pace) * (1 - Math.exp(-dt / 0.08));
      this.empty = slips ? this.empty + says * slips : 0;
      const none = this.empty >= SLIPS;
      this.waited = none ? 0 : this.waited + dt;
      this.there = !none && (this.there || this.pace < CALM || this.waited > WAITED);
    }
    this.seenFor++;
    const anew = this.empty >= SLIPS && this.show < FAINT;
    if (anew) this.heldFor = 0;
    if (this.there && this.show) this.heldFor += dt;
    return anew;
  }

  /** `dt` seconds later on the screen. */
  step(dt: number): number {
    this.awaited = Math.max(this.awaited - dt, 0);
    const held = this.there && this.seenFor >= SETTLE && this.empty < SLIPS;
    const here = held && !this.awaited && !this.leaving;
    const pace = here ? APPEAR : this.leaving || (this.left && !this.seenFor) ? LEAVES : FADE;
    this.show += ((here ? 1 : 0) - this.show) * (1 - Math.exp(-dt / pace));
    if (this.show < 0.004) this.show = 0;
    else if (here && this.show > 0.985) this.show = 1;
    return this.show;
  }
}
