/** How long a followed value takes to cover two thirds of the way, in seconds: a wheel's notch is no jerk. */
const FOLLOW = 0.16;
/** Nearer than this to where it is going, a value has arrived. */
const NEAR = 0.0004;

/** One step of a value toward where it is going, the same whatever the screen's rate. */
export function follow(value: number, goal: number, seconds: number): number {
  const next = goal + (value - goal) * Math.exp(-seconds / FOLLOW);
  return Math.abs(next - goal) < NEAR ? goal : next;
}

type Step = (seconds: number) => boolean;

const steps = new Set<Step>();
let frame = 0;
let last = 0;

function tick(now: number) {
  // A page that was away does not leap.
  const seconds = Math.min(0.05, (now - last) / 1000);
  last = now;
  for (const step of steps) if (!step(seconds)) steps.delete(step);
  frame = steps.size > 0 ? requestAnimationFrame(tick) : 0;
}

/** Runs `step` every frame until it answers that it has arrived; one loop for the whole page, none when all is still. */
export function run(step: Step): () => void {
  steps.add(step);
  if (!frame) {
    last = performance.now();
    frame = requestAnimationFrame(tick);
  }
  return () => steps.delete(step);
}
