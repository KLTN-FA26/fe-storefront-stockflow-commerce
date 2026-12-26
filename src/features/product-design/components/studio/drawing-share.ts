/**
 * The part of the stage area's width the drawing takes beside the 3D product: while it is edited,
 * once it is only looked at, and how far the customer can move the line between the two. A plain
 * module: the server-rendered skeleton draws the same two boxes.
 */
export const DRAWING_SHARE = { edit: 0.56, view: 0.43, min: 0.3, max: 0.68 } as const;

export const drawingBasis = (share: number) => ({
  flexBasis: `${Number((share * 100).toFixed(2))}%`,
});
