import type { StudioServices } from "./studio-context";
import { choiceFrames } from "./studio-paint";

type FrameServices = Parameters<typeof choiceFrames>[0] & Pick<StudioServices, "surfaces">;

/**
 * Where round a cup's band the 3D view opens (SF-06), as a fraction from the seam: the middle of
 * the first print frame of the document's print choice. ½ (the front, opposite the seam) for a bag,
 * a cup with no choice yet, or one printed all round; ¼ for a cup printed on two sides, whose frames
 * sit at ¼ and ¾ (`printFrames`), so the customer sees a print, not the bare front between them.
 */
export const homeAround = (services: FrameServices): number => frameAround(services);

/** Where round the band the print frame of `side` is (the editor's `frameSide`), clamped to the frames there are. */
export function frameAround(services: FrameServices, side = 0): number {
  const body = services.surfaces.byCode.BODY;
  if (services.template.model.kind !== "parametric-cup" || !body) return 0.5;
  const windows = choiceFrames(services, body)?.windows ?? [];
  const frame = windows[Math.min(side, windows.length - 1)];
  const [u0, u1] = body.uRange;
  if (!frame || u1 <= u0) return 0.5;
  return ((frame.u0 + frame.u1) / 2 - u0) / (u1 - u0);
}
