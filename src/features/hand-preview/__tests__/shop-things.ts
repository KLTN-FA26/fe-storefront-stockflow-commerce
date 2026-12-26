import type { Thing } from "../engine/things";

/** Things as the shop has them, millimetres. */
export const cup: Thing = {
  body: { kind: "round", bottom: 30, top: 43.5, height: 135 },
  hold: "wrap",
};
export const bowl: Thing = {
  body: { kind: "round", bottom: 64, top: 72, height: 77 },
  hold: "palm",
};
export const box: Thing = {
  body: { kind: "square", width: 200, depth: 150, height: 80 },
  hold: "palm",
};
export const bag = {
  body: { kind: "square", width: 210, depth: 110, height: 270 },
  hold: "hang",
  cords: { mouth: 270, loop: 115, apart: 108, gusset: 104 },
} as const satisfies Thing;
