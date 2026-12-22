/**
 * Where things stand in the window, worked out from its size alone: the words' column, the cup on the opening screen
 * and at the design stage, the flat piece beside it with its measuring lines, the blanks at the press, the aisle. The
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
/** The cup's middle on the opening screen, in shares of the column and the stage; its size in its own unit. */
export const HERO_CUP = { x: 0.7, y: 0.47, size: 0.78, most: 0.845 } as const;

/** Off the sheet's top to its measuring line, and from a line to the far side of its figure, in pixels. */
export const DIMS = { gap: 18, label: 26 } as const;

/** What the words take of the column, and the air kept between them and any object. */
const WORDS = 0.335;
const AIR = 0.03;
/** Where the cup's foot stands on the table, down the stage. */
const FLOOR = 0.82;
/** The middle the words, the cup and its flat piece have in common, down the stage. */
const LEVEL = 0.5;
/** The air between the words and the cup, and between the cup and its flat piece, in shares of the column. */
const BETWEEN = 0.044;
/** The cup's share of the width it has together with the flat piece: it stays the larger thing to look at. */
const CUP_SHARE = 0.4;
/** Where the cup stands alone, across what the words leave free: near where it stands beside the flat piece later. */
const ALONE = 0.46;
/** The page's own margin inside its column: `--page-x` of globals.css, as `column` below is its `--page-w`. */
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

  // What the words leave free, up to the line the header and the rail end on.
  const edge = width - pad;
  const free = edge - words.right;
  const wide = CUP_PICTURE.aspect * (CUP_PICTURE.right - CUP_PICTURE.left);
  const deep = CUP_PICTURE.foot - CUP_PICTURE.top;
  /** The cup of a width, from its left side and its foot. */
  const standing = (left: number, foot: number, body: number): CupPose => {
    const tall = body / wide;
    return {
      x:
        left +
        body / 2 +
        (0.5 - (CUP_PICTURE.left + CUP_PICTURE.right) / 2) * tall * CUP_PICTURE.aspect,
      y: foot - (CUP_PICTURE.foot - 0.5) * tall,
      height: tall,
    };
  };

  const alone = Math.min(0.8 * height * wide, free * 0.6);
  const design = standing(words.right + free * ALONE - alone / 2, FLOOR * height, alone);

  // The cup steps back a little on the table, which brings its middle level with the words'; the flat piece hangs in the
  // air beside it, whole, level with both, and ends where the page does. It is a drawing: it stands on nothing.
  const between = column * BETWEEN;
  const body = Math.min((free - 2 * between) * CUP_SHARE, height * 0.5);
  const start = words.right + between;
  const flat = standing(start, LEVEL * height + ((body / wide) * deep) / 2, body);
  const across = edge - start - body - between;
  const top = LEVEL * height - across / PIECE_ASPECT / 2;
  const sheet: Box = {
    left: edge - across,
    right: edge,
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
    // The height stands on the page's edge too, where the piece leans in from it; this is its figure, at the line's foot.
    upright: {
      left: sheet.right - 88,
      right: sheet.right,
      top: sheet.bottom + 4,
      bottom: sheet.bottom + DIMS.label,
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
