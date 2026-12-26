import type { PrintAreaCode } from "../engine/template/schema";
import { ART_RATIO, type ArtId } from "./art";
import { standingRow, type Around, type Cell } from "./cells";
import type { Ink } from "./palettes";
import type { Zone } from "./words";

// How the samples are built: each look says what goes on one cell of the product, in mm. The same sample has to fit
// a cake box's lid and a third of a soup bowl, so a look knows proportions and not sizes, and picks the drawing
// that fits best.

/** What a look puts on a cell, the lowest first. `y` is how far below the cell's middle the piece's own lies. */
export type Piece =
  /** A pattern under the whole face, a tile of it `tileMm` wide. */
  | { piece: "pattern"; art: ArtId; tileMm: number }
  | { piece: "drawing"; art: ArtId; widthMm: number; y: number; inks?: readonly Ink[] }
  /** Copies of a drawing side by side from edge to edge, standing on the cell's foot. */
  | { piece: "row"; art: ArtId; count: number }
  | { piece: "words"; zone: Zone; y: number; say?: boolean };

export type Stage = {
  /** The cell the product is looked at from first: the others go by its measures. */
  first: Cell;
  /** A bag, whose narrow sides go on from its front. */
  isBag: boolean;
  isCup: boolean;
  /** The print choice takes a pattern under a whole face. */
  patterns: boolean;
  /** White paper, or white ink: a pattern can have a white label on it. */
  labels: boolean;
};

export type Look = {
  /** The drawings it may need, the one that makes it first. */
  uses: readonly ArtId[];
  around?: Around;
  /** The pieces of `cell`; null when this look cannot be printed on the product. */
  dress(cell: Cell, stage: Stage): Piece[] | null;
};

/** The room for words in a drawing, in shares of its width. */
const ROOMS: Partial<Record<ArtId, Zone>> = {
  "label-round": { width: 0.8, height: 0.8, bulge: 2 },
  "label-oval": { width: 0.84, height: 0.57, bulge: 2 },
  "label-long": { width: 0.86, height: 0.32, bulge: 3.4 },
  plaque: { width: 0.82, height: 0.54, bulge: 5 },
  "plaque-long": { width: 0.85, height: 0.31, bulge: 5 },
  "frame-coffee": { width: 0.71, height: 0.56, bulge: 2.6 },
  "frame-flowers": { width: 0.71, height: 0.56, bulge: 2.6 },
  "frame-cut-paper": { width: 0.71, height: 0.56, bulge: 2.6 },
  "frame-flowers-wide": { width: 0.54, height: 0.57, bulge: 2.6 },
  "frame-cut-paper-wide": { width: 0.54, height: 0.57, bulge: 2.6 },
  "frame-dishes-wide": { width: 0.54, height: 0.57, bulge: 2.6 },
  "frame-flowers-long": { width: 0.49, height: 0.33, bulge: 3.4 },
  "frame-cut-paper-long": { width: 0.49, height: 0.33, bulge: 3.4 },
  "frame-dishes-long": { width: 0.49, height: 0.33, bulge: 3.4 },
  "frame-flowers-low": { width: 0.45, height: 0.22, bulge: 3.4 },
  "frame-cut-paper-low": { width: 0.45, height: 0.22, bulge: 3.4 },
  "frame-dishes-low": { width: 0.45, height: 0.22, bulge: 3.4 },
  "wreath-flowers": { width: 0.55, height: 0.55, bulge: 2 },
  "wreath-leaves": { width: 0.55, height: 0.55, bulge: 2 },
  "wreath-coffee": { width: 0.55, height: 0.55, bulge: 2 },
  "wreath-dishes": { width: 0.55, height: 0.55, bulge: 2 },
  "wreath-new-year": { width: 0.55, height: 0.55, bulge: 2 },
};

const roomIn = (art: ArtId, widthMm: number): Zone => {
  const { width, height, bulge } = ROOMS[art] ?? { width: 0.8, height: 0.8, bulge: 2 };
  return { width: width * widthMm, height: height * widthMm, bulge };
};

const box = (width: number, height: number): Zone => ({ width, height, bulge: Infinity });

/** The drawing of `arts` that covers most when each is as large as `width` × `height` lets it be. */
function fitting(arts: readonly ArtId[], width: number, height: number) {
  let best: { art: ArtId; widthMm: number; area: number } | null = null;
  for (const art of arts) {
    const ratio = ART_RATIO[art];
    const widthMm = Math.min(width, height / ratio);
    const area = widthMm ** 2 * ratio;
    if (!best || area > best.area) best = { art, widthMm, area };
  }
  return best;
}

/** A pattern's tile: about half as wide as a face, and nearly a whole cell of a cup, which is seen from closer by. */
const tileFor = ({ first, isCup }: Stage) =>
  Math.min(108, Math.max(42, Math.sqrt(first.width * first.height) * (isCup ? 0.76 : 0.5)));

const pattern = (art: ArtId, stage: Stage): Piece[] =>
  stage.patterns ? [{ piece: "pattern", art, tileMm: tileFor(stage) }] : [];

/** On the long walls of a box the name once more, small. */
const nameOnWall = (cell: Cell): Piece[] =>
  cell.place === "wall"
    ? [{ piece: "words", zone: box(cell.width * 0.6, cell.height * 0.44), y: 0 }]
    : [];

/** How much of a face a label takes: the pattern has to be seen round it. */
const labelShare = ({ isCup }: Stage, { height }: Cell) =>
  isCup ? { width: 0.78, height: height < 75 ? 0.8 : 0.64 } : { width: 0.66, height: 0.64 };
const FRAME_SHARE = 0.9;
/** A frame smaller than this share of a cell is a stamp on it, not a frame round it. */
const LEAST_FRAME = 0.5;

const LABELS = ["label-round", "label-oval", "label-long"] as const;
export const PLAQUES = ["plaque", "plaque-long"] as const;

/**
 * A pattern on every face, the words on a label lying on it. Where nothing white prints, as on brown paper, a frame of
 * the same drawings stands round the words instead.
 */
export function labelled({
  ground,
  frames = [],
  labels = LABELS,
  inks,
}: {
  ground: ArtId;
  frames?: readonly ArtId[];
  labels?: readonly ArtId[];
  /** The label's paper and its line. */
  inks?: readonly [Ink, Ink];
}): Look {
  return {
    uses: [ground, ...frames, ...labels],
    dress(cell, stage) {
      if (cell.place !== "main") return pattern(ground, stage);
      if (stage.labels && stage.patterns) {
        const share = labelShare(stage, cell);
        const label = fitting(labels, cell.width * share.width, cell.height * share.height);
        if (!label) return null;
        const { art, widthMm } = label;
        return [
          ...pattern(ground, stage),
          { piece: "drawing", art, widthMm, y: 0, ...(inks ? { inks } : {}) },
          { piece: "words", zone: roomIn(art, widthMm), y: 0, say: true },
        ];
      }
      const width = cell.width * (stage.isCup ? 1 : FRAME_SHARE);
      const frame = fitting(frames, width, cell.height * 0.94);
      if (!frame || frame.area < LEAST_FRAME * cell.width * cell.height) return null;
      const { art, widthMm } = frame;
      return [
        { piece: "drawing", art, widthMm, y: 0 },
        { piece: "words", zone: roomIn(art, widthMm), y: 0, say: true },
      ];
    },
  };
}

/** The words above what stands `standing` mm high on the foot of the cell. */
function wordsAbove(cell: Cell, standing: number, say = false): Piece {
  const sky = cell.height - standing;
  return {
    piece: "words",
    zone: box(cell.width * 0.8, sky * 0.7),
    // A little below the middle: things that stand rarely reach their full height everywhere.
    y: -cell.height / 2 + sky * 0.53,
    say,
  };
}

/** Of `arts`, the drawing and the number of copies that stand nearest to `wanted` mm high. */
function rowOf(arts: readonly ArtId[], cell: Cell, wanted: number) {
  const rows = arts.flatMap((art) =>
    [1, 2, 3].map((count) => {
      const { height } = standingRow(cell, ART_RATIO[art], count);
      // One drawing from edge to edge looks drawn for the face, two look like a border.
      const off = Math.abs(height - wanted) / cell.height + 0.08 * (count - 1);
      return { art, count, height, off };
    }),
  );
  const low = rows.filter(({ height }) => height < 0.86 * cell.height);
  return low.reduce<(typeof rows)[number] | null>(
    (best, row) => (best && best.off <= row.off ? best : row),
    null,
  );
}

/** How much of a face what grows on it takes. */
const STANDS = 0.44;

/** Something growing from the foot of every face, the words in the open above it. */
export function standing(arts: readonly ArtId[]): Look {
  return {
    uses: arts,
    dress(cell, stage) {
      if (cell.place === "foot") return [];
      const isMain = cell.place === "main";
      // Round the corner of a bag it grows on as high as in front; the walls of a box are low.
      const { first, isBag } = stage;
      const inFront = isBag ? rowOf(arts, first, STANDS * first.height) : null;
      const beside = inFront?.height ?? 0.7 * cell.height;
      const row = rowOf(arts, cell, isMain ? STANDS * cell.height : beside);
      if (!row) return null;
      const { art, count, height } = row;
      const grown: Piece = { piece: "row", art, count };
      return isMain ? [grown, wordsAbove(cell, height, true)] : [grown];
    },
  };
}

/** A band across the foot of the main faces, the words above it, and the band's own pattern all over the others. */
export function banded(band: ArtId, ground: ArtId): Look {
  return {
    uses: [band, ground],
    dress(cell, stage) {
      const ratio = ART_RATIO[band];
      const countOn = (on: Cell) => Math.max(1, Math.ceil((on.width * ratio) / (0.47 * on.height)));
      if (cell.place !== "main") {
        // The pattern's tile is half the band long: its pieces are then as large as those of the band.
        const tileMm = stage.first.width / countOn(stage.first) / 2;
        return stage.patterns ? [{ piece: "pattern", art: ground, tileMm }] : [];
      }
      const count = countOn(cell);
      const { height } = standingRow(cell, ratio, count);
      return [{ piece: "row", art: band, count }, wordsAbove(cell, height)];
    },
  };
}

const RING_HEIGHT = 0.88;
/** On a smaller ring nobody reads the words in it. */
const LEAST_RING_MM = 40;

/** The words in a ring of drawings, the paper bare round it. */
export function ringed(ring: ArtId): Look {
  return {
    uses: [ring],
    // Round a low bowl more than three, or they would be lost on it.
    around: ({ width, height }) => Math.max(3, Math.floor(width / (1.7 * RING_HEIGHT * height))),
    dress(cell, stage) {
      if (cell.place !== "main") return nameOnWall(cell);
      const share = stage.isCup ? 0.95 : 0.88;
      const widthMm = Math.min(cell.width * share, cell.height * RING_HEIGHT);
      if (widthMm < LEAST_RING_MM) return null;
      return [
        { piece: "drawing", art: ring, widthMm, y: 0 },
        { piece: "words", zone: roomIn(ring, widthMm), y: 0 },
      ];
    },
  };
}

/** Nothing but words, large, on the main faces; with `ground`, a pattern on the rest of the product. */
export function worded(ground?: ArtId): Look {
  return {
    uses: ground ? [ground] : [],
    dress(cell, stage) {
      if (cell.place !== "main")
        return ground && stage.patterns ? pattern(ground, stage) : nameOnWall(cell);
      const zone = box(cell.width * (stage.isCup ? 0.84 : 0.76), cell.height * 0.7);
      return [{ piece: "words", zone, y: 0, say: true }];
    },
  };
}

/** Cells of one face together, the faces in the order of `cells`. */
export function byFace(cells: readonly Cell[]): Map<PrintAreaCode, Cell[]> {
  const faces = new Map<PrintAreaCode, Cell[]>();
  for (const cell of cells) faces.set(cell.code, [...(faces.get(cell.code) ?? []), cell]);
  return faces;
}
