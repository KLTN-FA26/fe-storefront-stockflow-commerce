import type { QueryClient } from "@tanstack/react-query";

import { isWebGLAvailable, type FontRegistry } from "../engine";
import { abortable } from "./studio/deadline";
import { loadDesignSession } from "./studio/load-design-session";

import type { Drawing } from "../draft-pictures";

/** Longest edge of the 3D picture, in px. */
const DESIGN_3D_PX = 1024;

/**
 * One design drawn on its model, as a PNG on no ground: the design is loaded without the studio (its stored document,
 * images and fonts), the model is built offscreen and photographed at its home angle, as the preview sent for review is.
 * Where WebGL is missing there is no picture: the flat front of a cup is not what a list of cups shows. Lives apart so a
 * page loads it (three.js with it) only once it has a design to draw.
 */
export async function renderDesign3D(
  client: QueryClient,
  designId: string,
  fonts: FontRegistry,
  signal?: AbortSignal,
): Promise<Drawing> {
  if (!isWebGLAvailable()) throw new Error("WebGL is missing");
  const session = await loadDesignSession(client, designId, fonts, signal ? { signal } : {});
  try {
    // The signal also ends the preview's wait for the model and frees its offscreen viewer.
    const png = await abortable(session.exportRenderer.preview(DESIGN_3D_PX, signal), signal);
    const states = [
      ...Object.values(session.assetStatus).map(({ status }) => status),
      ...Object.values(session.fontStatus),
    ];
    return {
      picture: new Blob([new Uint8Array(png)], { type: "image/png" }),
      whole: !states.includes("error"),
    };
  } finally {
    session.release();
  }
}
