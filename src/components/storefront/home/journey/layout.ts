/**
 * Where things stand in the window, worked out from its size alone: the words' column, the cup on the opening screen
 * and at the design stage, the flat piece behind it with its measuring lines, the blanks at the press, the aisle. The
 * scene, the film and the test that nothing lies on anything else (`layout.test.ts`) read the same figures, and the
 * stylesheet lays the column and the opening cup out with the same rules (journey.module.css).
 */

/** The stored size of the cup's flat print area, when the print configuration answered. */
export interface FlatArea {
  widthMm: number;
  heightMm: number;
}

export interface Box {
  left: number;
  top: number;
  right: number;
  bottom: number;
}

/** The cup's picture is 4:5; the cup itself takes this much of it. */
export const CUP_PICTURE = {
  aspect: 0.8,
  left: 0.104,
  right: 0.895,
  top: 0.098,
  foot: 0.927,
} as const;
/** Width over height of the wall laid flat (`FLAT` of band-scene.ts): the 12 oz template and the bare strip under it. */
export const PIECE_ASPECT = 2.089;
/** How much wider than the cup its wall is once laid flat, both at one scale. */
export const PIECE_SPREAD = 2.897;
/** How much of the cup stands out past the flat piece; the rest of it hides that piece's empty corner. */
const CLEAR = 0.52;
/** The cup's middle on the opening screen, in shares of the column and the stage; its size in its own unit. */
export const HERO_CUP = { x: 0.7, y: 0.47, size: 0.78, most: 0.845 } as const;

/** Off the sheet's edge to a measuring line, and from the line to the far side of its figure, in pixels. */
export const DIMS = { gap: 18, label: 26 } as const;

/** What the words take of the column, and the air kept between them and any object. */
const WORDS = 0.335;
const AIR = 0.03;
/** Where the cup's foot stands on the table, down the stage. */
const FLOOR = 0.82;
/** The middle of the cup and its flat piece together: between the words' middle and that of the picture over the rail. */
const LEVEL = 0.476;
const EDGE = 40;

/** The first stack's left edge, the front one's right and the last one's, in shares of the photograph of the blanks. */
const STACKS = { left: 0.035, front: 0.86, right: 0.98 } as const;

/** How much further than itself the photograph of the blanks was drawn, in its own widths and heights. */
export const BEYOND = { left: 0.6, below: 0.35 } as const;

export interface CupPose {
  /** The middle of its picture and the height of that. */
  x: number;
  y: number;
  height: number;
}

export const cupBody = ({ x, y, height }: CupPose): Box => {
  const width = height * CUP_PICTURE.aspect;
  return {
    left: x + (CUP_PICTURE.left - 0.5) * width,
    right: x + (CUP_PICTURE.right - 0.5) * width,
    top: y + (CUP_PICTURE.top - 0.5) * height,
    bottom: y + (CUP_PICTURE.foot - 0.5) * height,
  };
};

/** `width` and `height`: the stage, which is the window less the header. */
export function layoutFor(width: number, height: number) {
  const column = Math.min(width, Math.max(1360, height * 1.9));
  const pad = (width - column) / 2 + EDGE;
  const unit = Math.min(height * 1.25, column * 0.55);
  /** A photograph of 16:9 that covers the stage. */
  const frame = { width: Math.max(width, (height * 16) / 9), height: 0 };
  frame.height = (frame.width * 9) / 16;
  const words: Box = { left: pad, right: pad + column * WORDS, top: 0, bottom: height };

  const hero: CupPose = {
    x: width / 2 + (HERO_CUP.x - 0.5) * column,
    y: HERO_CUP.y * height,
    height: Math.min(HERO_CUP.size * unit, HERO_CUP.most * height),
  };

  // The free part of the table, right of the words.
  const from = words.right + column * AIR;
  const to = width - EDGE;
  const floor = FLOOR * height;
  const wide = CUP_PICTURE.aspect * (CUP_PICTURE.right - CUP_PICTURE.left);
  const standing = (left: number, body: number): CupPose => {
    const tall = body / wide;
    return {
      x:
        left +
        body / 2 +
        (0.5 - (CUP_PICTURE.left + CUP_PICTURE.right) / 2) * tall * CUP_PICTURE.aspect,
      y: floor - (CUP_PICTURE.foot - 0.5) * tall,
      height: tall,
    };
  };

  const alone = Math.min(0.8 * height * wide, (to - from) * 0.6);
  const design = standing((from + to) / 2 - alone / 2, alone);

  // The flat piece hangs in the air behind the cup, at the cup's own scale, with as much air left of the two as right of
  // them. It is a drawing, not a thing on the table: it stops well over the cup's foot, and the group's middle is level
  // with the words. A tall window gives the group more air, a low one bounds the piece.
  const free = width - words.right;
  const body = Math.min((free * 0.85) / (PIECE_SPREAD + CLEAR), height * 0.385);
  const across = body * PIECE_SPREAD;
  const start = words.right + (free - across - body * CLEAR) / 2;
  const flat = standing(start, body);
  const top = (2 * LEVEL - FLOOR) * height + DIMS.gap + DIMS.label;
  const sheet: Box = {
    left: start + body * CLEAR,
    right: start + body * CLEAR + across,
    top,
    bottom: top + across / PIECE_ASPECT,
  };
  const dims = {
    across: {
      left: sheet.left,
      right: sheet.right,
      top: sheet.top - DIMS.gap - DIMS.label,
      bottom: sheet.top - DIMS.gap + 5,
    } satisfies Box,
    upright: {
      left: sheet.right + DIMS.gap - 5,
      right: sheet.right + DIMS.gap + DIMS.label,
      top: sheet.top,
      bottom: sheet.bottom,
    } satisfies Box,
  };

  // The photograph of the blanks stands beside the words and goes on behind them, to the left and below (BEYOND).
  const stacksFrom = words.right + column * AIR;
  // All four stacks where the window is wide; on a taller one the picture stays large and the last of them runs out of it.
  const shown = Math.max(
    (width - stacksFrom) / (STACKS.right - STACKS.left),
    Math.min(height * 1.53, (width - EDGE / 2 - stacksFrom) / (STACKS.front - STACKS.left)),
    // The window is always full.
    stacksFrom / (BEYOND.left + STACKS.left - 0.01),
    ((height * 16) / 9 / (1 + BEYOND.below)) * 1.01,
  );
  const blanks: Box = {
    left: stacksFrom - STACKS.left * shown,
    right: stacksFrom + (1 - STACKS.left) * shown,
    top: 0,
    bottom: (shown * 9) / 16,
  };
  const stacks: Box = { ...blanks, left: stacksFrom, right: width };

  return {
    column,
    pad,
    unit,
    frame,
    words,
    hero,
    design,
    flat,
    sheet,
    dims,
    blanks,
    stacks,
    /** The far end of the aisle, in shares of the window: right of the words, a little under the middle. */
    aisle: { x: Math.min(0.7, (words.right / width + 1) / 2), y: 0.52 },
  };
}

export type Layout = ReturnType<typeof layoutFor>;
