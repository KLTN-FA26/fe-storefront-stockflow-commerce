/**
 * The journey of the one cup, as numbers. A single scrubbed GSAP timeline tweens this plain object and the 3D scene
 * reads it every frame; React state never changes per frame. Time runs in beats: 0 is the opening screen, beat `n`
 * (1 to 5) fills the stretch from `n - 1` to `n`.
 *
 * Besides where things are, it carries how each beat is lit and shot - the key and rim lights, the air, the focus -
 * so the look changes with the story on the same scroll.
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
  /** A light crossing the print, 0 to 1: `glint` when the artwork lands (beat 1), `sweep` at the sample check (beat 3). */
  glint: number;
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
  /** The cup held up while its carton slides in under it; the cups nesting; the carton arriving; its flaps closing. */
  lift: number;
  stack: number;
  box: number;
  lid: number;
  /** The tape pulled across the lid, the label slapped on the front. */
  seal: number;
  label: number;
  /** The pallet sliding under the carton and the other cartons landing on it; the stretch film going round. */
  pallet: number;
  film: number;
  /** The truck backing up to the dock, the pallet rolling in, the truck leaving. */
  truck: number;
  load: number;
  /** The truck's roll-up door: 0 up, 1 down. */
  door: number;
  drive: number;
  /** The truck's lamps: headlights, tail lights (1 is braking), reversing lamps, the lamp inside the box. */
  head: number;
  tail: number;
  reverse: number;
  cabin: number;
  /** Which backdrop is up, 1 to 5 (the opening screen shares beat 1's). */
  scene: number;
  /** The key light: strength, its angle round the object from the camera (negative is camera left), its height. */
  key: number;
  keyAzim: number;
  keyElev: number;
  rim: number;
  /** 0 studio light, 1 dusk. */
  dusk: number;
  /** How thick the air is, in the shot's own scale. */
  haze: number;
  /** Depth of field: the size of the blur, and how far behind the subject the focus lies (the rack focus). */
  blur: number;
  focusBack: number;
}

export const JOURNEY_START: Readonly<Journey> = {
  wrap: 1,
  band: 0,
  bandX: -1.1,
  docs: 0,
  stamp: 0,
  glint: 0,
  sweep: 0,
  spin: 1,
  camDist: 3.35,
  camElev: 0.11,
  camAzim: 0,
  tx: 0,
  ty: 0.5,
  tz: 0,
  shift: 0.21,
  lift: 0,
  stack: 0,
  box: 0,
  lid: 0,
  seal: 0,
  label: 0,
  pallet: 0,
  film: 0,
  truck: 0,
  load: 0,
  door: 1,
  drive: 0,
  head: 0,
  tail: 0,
  reverse: 0,
  cabin: 0,
  scene: 1,
  key: 3.4,
  keyAzim: -0.85,
  keyElev: 0.72,
  rim: 2.2,
  dusk: 0,
  haze: 0.2,
  blur: 3,
  focusBack: 0,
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
export const STILL_TIMES = [0, 0.8, 1.72, 2.68, 3.96, 4.6] as const;

/** The least of the timeline API this file needs; `gsap.core.Timeline` fits it. */
interface TimelineLike {
  to(target: object, vars: Record<string, unknown>, position: number): unknown;
  addLabel(label: string, position: number): unknown;
}

/**
 * Adds the scene's part of the timeline. Things arriving ease out, things leaving ease in (script, section 2); the
 * whole runs on scroll, so durations are shares of a beat, not seconds. Each beat has one thing to look at and one
 * moment: the glint when the artwork lands, the stamp, the light across the proof, the label, the tail lights.
 */
export function addJourney(timeline: TimelineLike, journey: Journey): void {
  const move = (vars: Partial<Journey>, at: number, duration: number, ease = "power2.out") =>
    timeline.to(journey, { ...vars, duration, ease }, at);
  BEATS.forEach((beat) => timeline.addLabel(beat, labelTime(beat)));

  // Beat 1, the design desk: the print lifts off, the flat band comes in beside the cup and wraps round it; a glint.
  move({ spin: 0, camDist: 4.9, ty: 0.46, camAzim: -0.1 }, 0, 0.3, "power2.inOut");
  move({ wrap: 0 }, 0.02, 0.14, "power1.in");
  move({ band: 1, bandX: -0.84 }, 0.08, 0.2);
  move({ wrap: 1 }, 0.28, 0.36, "power1.inOut");
  move({ band: 0, bandX: -0.5 }, 0.4, 0.2, "power1.in");
  move({ keyAzim: -0.45, key: 3.8 }, 0.3, 0.4, "power1.inOut");
  move({ glint: 1 }, 0.62, 0.2, "none");

  // Beat 2, the office: the quote and the contract come in behind the cup; the stamp lands and the focus goes to it.
  move({ scene: 2 }, 0.96, 0.2, "none");
  move({ docs: 1, camAzim: -0.2, camDist: 5.3, keyAzim: -0.7 }, 1.06, 0.32);
  move({ stamp: 1 }, 1.48, 0.1, "power2.in");
  move({ focusBack: 1.25, blur: 4 }, 1.44, 0.14, "power1.inOut");
  move({ focusBack: 0, blur: 3 }, 1.86, 0.12, "power1.inOut");

  // Beat 3, the print floor: the papers leave, the camera closes in on the proof, raking light, a bar of light.
  move({ scene: 3 }, 1.96, 0.2, "none");
  move({ docs: 0, stamp: 0 }, 2.0, 0.14, "power1.in");
  move(
    { camDist: 2.05, ty: 0.52, camElev: 0.05, camAzim: 0.2, keyAzim: -1.2, keyElev: 0.4, blur: 6 },
    2.06,
    0.4,
    "power2.inOut",
  );
  move({ sweep: 1 }, 2.4, 0.42, "none");

  // Beat 4, the warehouse: the cup is lifted, its carton slides in under it, the cups nest, flaps, tape, label.
  move({ scene: 4 }, 2.96, 0.2, "none");
  move(
    {
      camDist: 9.8,
      camElev: 0.13,
      camAzim: 0.5,
      ty: 1.15,
      keyAzim: -0.8,
      keyElev: 0.8,
      blur: 3,
      key: 3.4,
    },
    3.0,
    0.3,
    "power2.inOut",
  );
  move({ lift: 1 }, 3.0, 0.12, "power2.inOut");
  move({ box: 1 }, 3.06, 0.2);
  move({ stack: 1 }, 3.2, 0.3, "none");
  move({ lid: 1 }, 3.48, 0.12, "none");
  move({ seal: 1 }, 3.58, 0.08, "none");
  move({ label: 1 }, 3.65, 0.06, "none");
  // Back out to the pallet: the deck slides under, the cartons land, the film goes round.
  move(
    { camDist: 26, tx: 2.9, ty: 2.5, tz: -1.9, camElev: 0.1, camAzim: 0.44 },
    3.74,
    0.24,
    "power2.inOut",
  );
  move({ pallet: 1 }, 3.74, 0.19, "none");
  move({ film: 1 }, 3.92, 0.07, "none");

  // Beat 5, the dock at dusk: the truck backs up, its door rolls up, the pallet rolls in, lamps on, away.
  move({ scene: 5 }, 3.98, 0.18, "none");
  move(
    { dusk: 1, key: 3.8, keyAzim: -1.0, keyElev: 0.36, rim: 3.2, haze: 0.3 },
    4.0,
    0.3,
    "power1.inOut",
  );
  move(
    { camDist: 44, tx: -16.5, ty: 2.1, tz: -2.6, camAzim: 0.5, camElev: 0.07, blur: 1.6 },
    4.0,
    0.3,
    "power2.inOut",
  );
  move({ reverse: 1, tail: 0.35 }, 4.03, 0.03, "none");
  move({ truck: 1 }, 4.04, 0.26);
  move({ tail: 1 }, 4.24, 0.04, "none");
  move({ reverse: 0, tail: 0.35 }, 4.31, 0.03, "none");
  move({ door: 0, cabin: 1 }, 4.32, 0.09, "power1.inOut");
  move({ load: 1 }, 4.4, 0.22, "power1.inOut");
  move({ door: 1 }, 4.62, 0.07, "power1.inOut");
  move({ cabin: 0, head: 1 }, 4.68, 0.04, "none");
  move({ drive: 1 }, 4.78, 0.22, "power2.in");
  // The camera goes with it a few metres, then swings round to watch it leave: the tail lamps shrink into the dusk.
  move({ tx: -24, ty: 2.6, camAzim: 1.24, camDist: 50 }, 4.78, 0.22, "power1.inOut");
}
