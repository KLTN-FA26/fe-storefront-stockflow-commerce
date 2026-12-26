import type { MeshStandardMaterial } from "three";

import type { Look } from "./paper";

/**
 * Clear plastic without a file of its own: one even sheet, which the tool draws as a light veil, having nothing to show behind
 * it. Before a room that would be fog. There such a sheet is the gleam of its two faces and next to nothing else.
 */

/** What the two faces mirror of the room to somebody who looks straight at the sheet: more and more towards its edge, there all. */
const MIRRORS = 0.09;
/** What the plastic itself keeps back where one looks straight through it. */
const KEEPS = 0.025;
/** A denser plastic than this is milky, and is drawn as it comes. */
const MILKY = 0.45;

/** Whether this is such a sheet; a file has the gleam of its plastic in the colours of its points. */
export const isSheer = ({ transparent, opacity, vertexColors }: MeshStandardMaterial) =>
  transparent && opacity < MILKY && !vertexColors;

export const SHEER: Look = {
  name: "sheer",
  fragment: {
    head: "",
    colour: "",
    // what it covers and what it adds are not the same: the picture is put together from the first, so the light is divided by it
    end: /* glsl */ `
      float facing = clamp(dot(normal, geometryViewDir), 0.0, 1.0);
      float mirrors = ${MIRRORS} + ${1 - MIRRORS} * pow(1.0 - facing, 5.0);
      float keeps = 1.0 - exp(-${KEEPS} / max(facing, 0.06));
      vec3 gleam = max(outgoingLight - totalDiffuse, 0.0);
      diffuseColor.a = 1.0 - (1.0 - mirrors) * (1.0 - keeps);
      outgoingLight = (gleam + totalDiffuse * keeps) / diffuseColor.a;
    `,
  },
};
