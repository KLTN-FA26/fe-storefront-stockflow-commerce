/**
 * The journey of the one cup, as numbers. A single scrubbed GSAP timeline tweens this plain object and the 3D scene
 * reads it every frame; React state never changes per frame. Time runs in beats: 0 is the opening screen, beat `n`
 * (1 to 5) fills the stretch from `n - 1` to `n`.
 */
export interface Journey {
  /** How far round the cup the print is revealed, 0 to 1. */
  wrap: number;
  /** The flat 2D band next to the cup: opacity, and its place on x. */
  band: number;
  bandX: number;
  /** The quote and the contract behind the cup, 0 away to 1 in place; the "signed" stamp. */
  docs: number;
  stamp: number;
  /** The light bar crossing the print, 0 to 1. */
  sweep: number;
  /** 1 while the cup turns by itself and by dragging; 0 when it faces the camera. */
  spin: number;
  camDist: number;
  camElev: number;
  camAzim: number;
  tx: number;
  ty: number;
  tz: number;
  /** How far left of the frame's centre the camera looks, as a share of the width: the subject sits right of the copy. */
  shift: number;
  /** Cups stacking into the carton, the carton arriving, its flaps closing, cartons building the pallet. */
  stack: number;
  box: number;
  lid: number;
  pallet: number;
  /** The truck arriving, the pallet going in, the doors closing, the truck leaving. */
  truck: number;
  load: number;
  door: number;
  drive: number;
}

export const JOURNEY_START: Readonly<Journey> = {
  wrap: 1,
  band: 0,
  bandX: -1.1,
  docs: 0,
  stamp: 0,
  sweep: 0,
  spin: 1,
  camDist: 3.35,
  camElev: 0.11,
  camAzim: 0,
  tx: 0,
  ty: 0.5,
  tz: 0,
  shift: 0.21,
  stack: 0,
  box: 0,
  lid: 0,
  pallet: 0,
  truck: 0,
  load: 0,
  door: 0,
  drive: 0,
};

export function createJourney(): Journey {
  return { ...JOURNEY_START };
}

export const BEATS = ["c1", "c2", "c3", "c4", "c5"] as const;
export type Beat = (typeof BEATS)[number];
export const JOURNEY_LENGTH = BEATS.length;

/** The moment of a beat when its picture has settled: where a progress dot scrolls to. */
export function labelTime(beat: Beat): number {
  return BEATS.indexOf(beat) + 0.72;
}

/** The six moments the stills A5-0 to A5-5 are captured at. */
export const STILL_TIMES = [0, 0.8, 1.85, 2.92, 3.69, 4.58] as const;

/** The least of the timeline API this file needs; `gsap.core.Timeline` fits it. */
interface TimelineLike {
  to(target: object, vars: Record<string, unknown>, position: number): unknown;
  addLabel(label: string, position: number): unknown;
}

/**
 * Adds the scene's part of the timeline. Things arriving ease out, things leaving ease in (script, section 2); the
 * whole runs on scroll, so durations are shares of a beat, not seconds.
 */
export function addJourney(timeline: TimelineLike, journey: Journey): void {
  const move = (vars: Partial<Journey>, at: number, duration: number, ease = "power2.out") =>
    timeline.to(journey, { ...vars, duration, ease }, at);
  BEATS.forEach((beat) => timeline.addLabel(beat, labelTime(beat)));

  // Beat 1: the print lifts off, the flat band comes in beside the cup, then wraps round it.
  move({ spin: 0, camDist: 4.9, ty: 0.46 }, 0, 0.3, "power2.inOut");
  move({ wrap: 0 }, 0.02, 0.14, "power1.in");
  move({ band: 1, bandX: -0.84 }, 0.08, 0.2);
  move({ wrap: 1 }, 0.3, 0.42, "power1.inOut");
  move({ band: 0, bandX: -0.5 }, 0.42, 0.2, "power1.in");

  // Beat 2: the quote and the contract slide in behind the cup; the contract is signed.
  move({ docs: 1 }, 1.08, 0.3);
  move({ stamp: 1 }, 1.48, 0.14);

  // Beat 3: the papers leave, the camera closes in on the print, a light bar crosses it.
  move({ docs: 0, stamp: 0 }, 2.0, 0.16, "power1.in");
  move({ camDist: 2.3, ty: 0.5, camElev: 0.06 }, 2.08, 0.4, "power2.inOut");
  move({ sweep: 1 }, 2.4, 0.42, "none");

  // Beat 4: back out; cups stack into the carton, its flaps close, cartons build the pallet.
  move({ camDist: 9.6, camElev: 0.34, camAzim: 0.5, ty: 0.9 }, 3.0, 0.3, "power2.inOut");
  move({ stack: 1 }, 3.06, 0.3, "none");
  move({ box: 1 }, 3.3, 0.18);
  move({ lid: 1 }, 3.5, 0.14);
  move({ camDist: 26, tx: 2.9, ty: 2.5, tz: -1.9, camElev: 0.3 }, 3.72, 0.26, "power2.inOut");
  move({ pallet: 1 }, 3.74, 0.24, "none");

  // Beat 5: the truck pulls in on the far lane, the pallet goes in through the rear, the doors close, it drives off.
  move(
    { camDist: 50, tx: -2.0, ty: 3.9, tz: -8, camAzim: 0.42, camElev: 0.24 },
    4.0,
    0.3,
    "power2.inOut",
  );
  move({ truck: 1 }, 4.04, 0.3);
  move({ load: 1 }, 4.34, 0.28, "power1.inOut");
  move({ door: 1 }, 4.62, 0.1);
  move({ drive: 1 }, 4.76, 0.22, "power1.in");
}
