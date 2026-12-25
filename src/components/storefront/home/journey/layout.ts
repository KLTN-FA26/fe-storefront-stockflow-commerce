/**
 * Where things stand in the window, worked out from its size alone: the words' column, the cup on the opening screen
 * and at the design stage, the flat piece beside it, the blanks at the press, the aisle and the wall at its end. The
 * scene, the film and the test that nothing lies on anything else (`layout.test.ts`) read the same figures, and the
 * stylesheet lays the column and the opening cup out with the same rules (journey.module.css).
 */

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
export const PIECE_ASPECT = 2.104;
/** The cup's middle on the opening screen, in shares of the column and the stage; its size in its own unit. */
const HERO_CUP = { x: 0.7, y: 0.47, size: 0.78, most: 0.845 } as const;

/** What the words take of the column, and the air kept between them and any object. */
const WORDS = 0.335;
const AIR = 0.03;
/** Where the cup's foot stands on the table, down the stage. */
const FLOOR = 0.82;
/** The middle the cup and its flat piece have in common, down the stage: under the piece stands what it is. */
const LEVEL = 0.485;
/** The air between the cup and its flat piece, in shares of the column. */
const BETWEEN = 0.055;
/** How much closer the camera creeps to what stands at a place while the page goes through it (direct.ts). */
export const CREEP = 0.03;
/** Where the cup stands beside its flat piece it has done so for all of the place before and half of this one. */
const LEANT = 1 + CREEP * 1.5;
/** Where the cup stands alone, across what the words leave free. */
const ALONE = 0.46;
/** The page's column and the margin inside it, in rem: `--page-w` and `--page-x` of globals.css. */
const COLUMN = 85;
const EDGE = 2.5;

/** The first stack's left edge, the front one's right and the last one's, in shares of the photograph of the blanks. */
const STACKS = { left: 0.035, front: 0.86, right: 0.98 } as const;

/** Where the first of them comes to rest across the window at the latest: its left part is the words'. */
const CLEAR = 0.462;
/** How far down the photograph the front stack stands, and how far down the stage that may come. */
const FRONT_FOOT = 0.93;
const LOWEST = 0.9;

/**
 * The aisle as the film draws it (film.ts), in units of its photograph's height at the end wall: that wall's free part,
 * which the words of the stage are lettered on. Above the pallet truck, left of the pipe, under the roof's beams.
 */
const WALL = { left: -0.168, right: 0.126, top: -0.286 } as const;
/**
 * How far down the aisle the lens stands at rest, 1 being its end wall, how close it has drawn that by then, where its
 * horizon is down the stage, and the rem left over that wall: the camera goes on, and the words are gone before they
 * reach the header.
 */
const AISLE = { x: 0.51, at: 0.1, closest: 1.5, down: 0.62, over: 3.25 } as const;
/** The words' block on the wall: how wide it is laid out, in rem, how high for that, and what of the wall it takes. */
const LETTERED = { rem: 40, share: 0.9, tall: 36 / 40 } as const;

/** Air kept between what stands on the ground and the names at the foot, in pixels. */
export const STAGE_KEEP = 30;

/** How much further than itself the photograph of the blanks was drawn, in its own widths and heights. */
export const BEYOND = { left: 0.6, below: 0.35 } as const;
/** The dock's photograph goes on beyond itself too, for the lens that flies over its yard: scripts/extend-dock.py. */
export const DOCK = { src: "/landing/plates/p5-dock-wide.webp", across: 1.24, down: 1.2 } as const;
/** The part of the front stack the lens comes out of (projection.ts: `PAPER`), in shares of that photograph. */
export const NEAR = { left: 0.3825, top: 0.541, width: 0.34, height: 0.28 } as const;

export interface CupPose {
  /** The middle of its picture and the height of that. */
  x: number;
  y: number;
  height: number;
}

/** `width` and `height`: the stage, which is the window less the header; `rem`: the page's own, which grows with it. */
export function layoutFor(width: number, height: number, rem = 16) {
  const column = Math.min(width, Math.max(COLUMN * rem, height * 1.9));
  const pad = (width - column) / 2 + EDGE * rem;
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

  // Their words gone, the cup goes over to where those stood, as large as it was, and the flat piece hangs in the air
  // beside it, whole and level with it, up to the line the page ends on. It is a drawing: it stands on nothing.
  const between = column * BETWEEN;
  const [side, room] = [width / 2 - (width / 2 - pad) / LEANT, (width - 2 * pad) / LEANT];
  const body = Math.min(alone, (room - between) * 0.34);
  const flat = standing(side, LEVEL * height + ((body / wide) * deep) / 2, body);
  const across = Math.min(room - body - between, height * 0.6 * PIECE_ASPECT);
  // What a low window leaves of the width is shared out on both sides.
  const spare = (room - body - between - across) / 2;
  flat.x += spare;
  const left = side + spare + body + between;
  const top = LEVEL * height - across / PIECE_ASPECT / 2;
  const sheet: Box = { left, right: left + across, top, bottom: top + across / PIECE_ASPECT };

  // The photograph of the blanks stands beside the words and goes on behind them, to the left and below (BEYOND).
  const stacksFrom = Math.max(words.right + column * AIR, width * CLEAR);
  // All four stacks where the window is wide; on a taller one the picture stays large and the last of them runs out of it.
  const shown = Math.max(
    (width - stacksFrom) / (STACKS.right - STACKS.left),
    Math.min(height * 1.53, (width - pad / 2 - stacksFrom) / (STACKS.front - STACKS.left)),
    // The window is full downwards; to the left the table goes on into the dark (film.ts).
    ((height * 16) / 9 / (1 + BEYOND.below)) * 1.01,
  );
  const tall = (shown * 9) / 16;
  // Over a low window the lens stands higher: the front stack keeps its foot in the picture.
  const raised = Math.min(0, LOWEST * height - FRONT_FOOT * tall);
  const blanks: Box = {
    left: stacksFrom - STACKS.left * shown,
    right: stacksFrom + (1 - STACKS.left) * shown,
    top: raised,
    bottom: raised + tall,
  };
  const stacks: Box = { ...blanks, left: stacksFrom, right: width };

  // The lens goes as far down the aisle as lets the words on its end wall be read, all of them under the header.
  const seen = Math.min(
    (AISLE.closest / (1 - AISLE.at)) * frame.height,
    (AISLE.down * height - AISLE.over * rem) / -WALL.top,
  );
  const lettered = (WALL.right - WALL.left) * LETTERED.share;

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
    blanks,
    stacks,
    aisle: {
      x: AISLE.x,
      /** Where the lens sets off from and where it comes to rest: down the aisle, how close, its horizon in the window. */
      from: { at: 0.01, close: 1, y: 0.52 },
      to: { at: AISLE.at, close: (seen * (1 - AISLE.at)) / frame.height, y: AISLE.down },
      /** The words' block on the wall: its middle in the aisle's units, and what of its laid out size a unit gives it. */
      words: {
        x: (WALL.left + WALL.right) / 2,
        y: WALL.top + (lettered * LETTERED.tall) / 2,
        scale: lettered / (LETTERED.rem * rem),
      },
    },
  };
}

export type Layout = ReturnType<typeof layoutFor>;
