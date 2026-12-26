import type { RectMm } from "../../engine";

/** Room left around the drawing at "Vừa khung", in CSS px. */
const GUTTER_PX = 24;

type Size = Pick<RectMm, "width" | "height">;

/** CSS px per mm that fits a drawing of `bounds` in `box` with the gutter around it. */
export function fitScale(box: Size, bounds: Size): number {
  const room = (length: number) => Math.max(length - 2 * GUTTER_PX, 0);
  return Math.min(room(box.width) / bounds.width, room(box.height) / bounds.height);
}

/**
 * The room beside a drawing of `bounds` that fits `box`, in CSS px. It stays as it is when the drawing is zoomed: the
 * view can then scroll to wherever a point of it was, so that any point, at the edge of a narrow drawing too, stays
 * under the pointer it is zoomed by.
 */
export function roomAround(box: Size, bounds: Size, scale: number) {
  const side = (length: number, drawn: number) => Math.max(Math.floor((length - drawn) / 2), 0);
  return {
    paddingInline: side(box.width, bounds.width * scale),
    paddingBlock: side(box.height, bounds.height * scale),
  };
}
