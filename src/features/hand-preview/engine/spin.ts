/** Turning the thing round its own middle, for a wrist only goes half way round: a push that runs out by itself. */

const FRICTION = 1.6;
/** Radians a second when it turns by itself. */
const SLOW = 0.55;

export class Spin {
  angle = 0;
  /** Turns on by itself until someone takes hold of it. */
  auto = false;
  private speed = 0;
  private held = false;

  /** Whether another drawing is needed without a new picture of the camera. */
  get moving() {
    return this.auto || Math.abs(this.speed) > 0.02;
  }

  /** Moved by a hand or a mouse, by an angle within a time. */
  push(angle: number, dt: number) {
    this.angle += angle;
    this.held = true;
    if (dt > 0) this.speed += (angle / dt - this.speed) * 0.4;
  }

  release() {
    this.held = false;
    this.speed = Math.max(-9, Math.min(9, this.speed));
  }

  step(dt: number) {
    if (this.held) return;
    if (this.auto) this.speed += (SLOW - this.speed) * (1 - Math.exp(-dt / 0.5));
    else this.speed *= Math.exp(-FRICTION * dt);
    this.angle += this.speed * dt;
  }

  stop() {
    this.speed = 0;
    this.held = false;
  }
}
