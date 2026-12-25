import type { Light } from "./lights";
import { type Place, placeOf, SAFE } from "./template";

interface Mover {
  glide: (to: Place, ms: number, then: () => void) => void;
  settle: () => void;
  /** Whether nobody has laid a hand on it yet. */
  free: () => boolean;
}

/**
 * The one move the star makes by itself when the page opens, so that one sees it can be moved: over the safe line
 * first, then onto the seam, so that both findings are read, and home. Returns what stops it.
 */
export function moveOnce(home: Place, outline: Light["outline"], { glide, settle, free }: Mover) {
  let next: ReturnType<typeof setTimeout> | undefined;
  const wait = (ms: number, then: () => void) => {
    next = setTimeout(() => free() && then(), ms);
  };
  const seam = placeOf("ON_SEAM", home, outline);
  const reach = Math.max(...outline.map(([across]) => across));
  const near = { ...seam, angle: seam.angle + (reach + SAFE / 2) / seam.radius };
  wait(1100, () => {
    if (window.scrollY > window.innerHeight / 3) return;
    glide(near, 1500, () =>
      wait(500, () => glide(seam, 900, () => wait(1300, () => glide(home, 1300, settle)))),
    );
  });
  return () => clearTimeout(next);
}
