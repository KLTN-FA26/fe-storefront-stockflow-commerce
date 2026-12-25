import type { KeyboardEvent, PointerEvent } from "react";

import { onBoard, type Place, placeFrom, pointOf, VIEW } from "./template";

/** Millimetres a key moves the star, and with Shift. */
const STEP = 2;
const STRIDE = 10;

const KEYS: Record<string, readonly [across: number, up: number]> = {
  ArrowLeft: [-1, 0],
  ArrowRight: [1, 0],
  ArrowUp: [0, 1],
  ArrowDown: [0, -1],
};

/** The transform of the piece one takes hold of; the drawn star has its own, in the drawing's millimetres. */
export function gripAt(place: Place): string {
  const [x, y] = pointOf(place).map((mm) => `calc(${mm.toFixed(2)} * var(--mm))`);
  return `translate(${x}, ${y}) rotate(${place.angle.toFixed(4)}rad)`;
}

/** Takes hold of it where the pointer is; the answer tells where each move of the pointer brings it. */
export function holdAt({ clientX, clientY }: PointerEvent, box: DOMRect, place: Place) {
  const mm = box.width / VIEW.wide;
  const [x, y] = pointOf(place);
  const [across, down] = [x * mm - clientX, y * mm - clientY];
  return (to: PointerEvent): Place =>
    onBoard(placeFrom((to.clientX + across) / mm, (to.clientY + down) / mm));
}

/** Where an arrow key brings it; `null` for every other key. */
export function steppedBy(event: KeyboardEvent, { angle, radius }: Place): Place | null {
  const way = KEYS[event.key];
  if (!way || event.ctrlKey || event.metaKey || event.altKey) return null;
  const step = event.shiftKey ? STRIDE : STEP;
  return onBoard({ angle: angle + (way[0] * step) / radius, radius: radius + way[1] * step });
}
