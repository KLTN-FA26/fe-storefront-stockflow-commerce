/**
 * Which of the three presentations the story takes. Decided from facts the browser reports; the page's HTML is the
 * `stacked` one, so a browser that runs no script, or fails before this is asked, still shows everything.
 *
 * - `stacked`: five blocks one under the other, each with its still (reduced motion; also the HTML as served).
 * - `stills`: the sticky stage with the five stills cross-fading as the page scrolls (motion, but no usable 3D).
 * - `scene`: the sticky stage with the live 3D scene.
 */
export type StageMode = "stacked" | "stills" | "scene";

export interface StageConditions {
  reducedMotion: boolean;
  /** The browser gave a WebGL context. */
  webgl: boolean;
  /** The scene threw while loading or drawing. */
  sceneFailed: boolean;
  /** The frame rate stayed under the floor for the whole watch window. */
  tooSlow: boolean;
}

export function resolveStageMode(conditions: StageConditions): StageMode {
  if (conditions.reducedMotion) return "stacked";
  if (!conditions.webgl || conditions.sceneFailed || conditions.tooSlow) return "stills";
  return "scene";
}

/** Whether this browser hands out a WebGL context at all; never throws. */
export function supportsWebgl(doc: Pick<Document, "createElement"> | undefined): boolean {
  if (!doc) return false;
  try {
    const canvas = doc.createElement("canvas");
    return Boolean(canvas.getContext("webgl2") ?? canvas.getContext("webgl"));
  } catch {
    return false;
  }
}
