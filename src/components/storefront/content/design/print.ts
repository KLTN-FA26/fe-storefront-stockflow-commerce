import { flow } from "./flow";
import { FRONTS } from "./lights";
import { PRINT } from "./template";

const down = (share: number) => PRINT.outer - share * (PRINT.outer - PRINT.inner);

/** The print on the template, bent to the wall. */
export const INKS = flow({
  fronts: FRONTS.length,
  place(along, share) {
    const [angle, radius] = [(2 * along - 1) * PRINT.half, down(share)];
    return [radius * Math.sin(angle), -radius * Math.cos(angle)];
  },
});

/** Where the name stands: how far either front is turned from straight up, and the circle its last line stands on. */
export const NAME = { turns: FRONTS, radius: down(0.925), centre: 0, mm: 1 } as const;
