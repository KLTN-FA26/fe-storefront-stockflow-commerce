import { describe, expect, it, vi } from "vitest";

import type { Background, DesignDocument, Hex, LibraryDrawing } from "../document/schema";
import { designDocumentSchema } from "../document/schema";
import { documentForSave } from "../document/library";
import { usedColours } from "../document/inks";
import { emptyDocument } from "../document/factory";
import { applyToPoint, invert } from "../geometry/affine";
import type { RectMm } from "../geometry/types";
import { compose } from "../render/compose";
import type { DrawOp } from "../render/ops";
import { drawPattern, tileCells, tilePaths } from "../render/tile";
import { areaFramed } from "../surfaces/area-frame";
import { createSurfaces } from "../surfaces";
import {
  bagM,
  FONTS,
  fakeMeasure,
  LEAF,
  LEAF_KEY,
  LIBRARY,
  recordingCtx,
  shapeEl,
  sizer,
  type RecordingCtx,
} from "./fixtures";

type PatternOp = Extract<DrawOp, { op: "pattern" }>;
type PatternBackground = Extract<Background, { kind: "pattern" }>;

const COLORS: Hex[] = ["#1F4D3A", "#C98D4E"];
const pattern = (over: Partial<PatternBackground> = {}): PatternBackground => ({
  kind: "pattern",
  drawing: LEAF_KEY,
  colors: COLORS,
  scale: 40,
  rotationDeg: 0,
  ...over,
});
const front = createSurfaces(bagM).byCode.FRONT!;
const opOf = (background: PatternBackground, surface = front, library = LIBRARY): PatternOp => {
  const ops = compose({
    surface,
    content: { background, elements: [] },
    library,
    target: "print",
    sizer,
    fonts: FONTS,
    measure: fakeMeasure,
  });
  return ops.find((op): op is PatternOp => op.op === "pattern")!;
};

const docWith = (background: unknown, library: unknown = LIBRARY): unknown => {
  const doc = emptyDocument(bagM);
  return {
    ...doc,
    library,
    surfaces: { ...doc.surfaces, FRONT: { background, elements: [] } },
  };
};
const accepts = (raw: unknown) => designDocumentSchema.safeParse(raw).success;

describe("a pattern background in the document", () => {
  it("is a library drawing with one colour per slot, its tile 15 to 120 mm wide", () => {
    expect(accepts(docWith(pattern()))).toBe(true);
    expect(accepts(docWith(pattern({ scale: 15 })))).toBe(true);
    expect(accepts(docWith(pattern({ scale: 120 })))).toBe(true);
    expect(accepts(docWith(pattern({ scale: 14.9 })))).toBe(false);
    expect(accepts(docWith(pattern({ scale: 121 })))).toBe(false);
    expect(accepts(docWith(pattern({ colors: ["#1F4D3A"] })))).toBe(false);
    expect(accepts(docWith(pattern(), {}))).toBe(false);
  });

  it("keeps its drawing when saved, and its colours are the design's", () => {
    const doc = designDocumentSchema.parse(docWith(pattern())) as DesignDocument;
    expect(documentForSave(doc).library).toEqual(LIBRARY);
    expect(usedColours(doc)).toEqual(COLORS);
  });
});

describe("composing a pattern", () => {
  it("lays tiles as wide as the scale, in the drawing's ratio", () => {
    expect(opOf(pattern()).tileMm).toEqual({ w: 40, h: 30 });
    const tall: LibraryDrawing = { ...LEAF, width: 300, height: 500 };
    const op = opOf(pattern({ scale: 30 }), front, { [LEAF_KEY]: tall });
    expect(op.tileMm.w).toBe(30);
    expect(op.tileMm.h).toBeCloseTo(50, 9);
  });

  it("starts from the middle of the print area, so the print file repeats it where the studio did", () => {
    const { x, y, width, height } = front.areaBounds;
    const shown = opOf(pattern({ rotationDeg: 30 }));
    const printed = opOf(pattern({ rotationDeg: 30 }), areaFramed(front));
    expect(shown.origin).toEqual({ x: x + width / 2, y: y + height / 2 });
    expect(printed.origin).toEqual({ x: width / 2, y: height / 2 });
  });
});

describe("the cells of a pattern", () => {
  const bounds: RectMm = { x: -10, y: 5, width: 266, height: 286 };
  const origin = { x: 100, y: 120 };

  it.each([
    [0, { w: 40, h: 30 }],
    [30, { w: 40, h: 30 }],
    [45, { w: 15, h: 15 }],
    [90, { w: 30, h: 50 }],
    [180, { w: 120, h: 90 }],
  ])("cover the whole surface turned by %i°", (rotationDeg, tileMm) => {
    const cells = tileCells(bounds, origin, tileMm, rotationDeg).map((m) => invert(m)!);
    for (let i = 0; i <= 12; i++)
      for (let j = 0; j <= 12; j++) {
        const x = bounds.x + (bounds.width * i) / 12;
        const y = bounds.y + (bounds.height * j) / 12;
        const covered = cells.some((toCell) => {
          const p = applyToPoint(toCell, { x, y });
          return Math.abs(p.x) <= tileMm.w / 2 + 1e-6 && Math.abs(p.y) <= tileMm.h / 2 + 1e-6;
        });
        expect(covered).toBe(true);
      }
  });

  it("are few: none lies wholly off the surface", () => {
    expect(tileCells({ x: 0, y: 0, width: 80, height: 60 }, { x: 20, y: 15 }, { w: 40, h: 30 }, 0))
      // Two across and two down fill it exactly.
      .toHaveLength(4);
  });
});

describe("the outlines of a tile", () => {
  const rect = (x: number, y: number, w: number, h: number) => [
    { c: "M" as const, x, y },
    { c: "L" as const, x: x + w, y },
    { c: "L" as const, x: x + w, y: y + h },
    { c: "L" as const, x, y: y + h },
    { c: "Z" as const },
  ];
  const tile = { w: 40, h: 30 };
  const starts = (path: ReturnType<typeof rect>) =>
    tilePaths([{ path, rule: "evenodd", color: "#1F4D3A" }], tile).map(({ path: p }) =>
      p.flatMap((cmd) => (cmd.c === "M" ? [[cmd.x, cmd.y]] : [])),
    );

  it("run on into the next tile where they stop at an edge", () => {
    // A stripe from the left edge to the right one.
    expect(starts(rect(-20, -2, 40, 4))).toEqual([[[-20, -2]], [[-60, -2]], [[20, -2]]]);
    // What pokes out on the right comes in on the left.
    expect(starts(rect(15, 0, 10, 4))).toEqual([[[15, 0]], [[-25, 0]]]);
  });

  it("take no copy of what stays inside, even in one path with what does not", () => {
    expect(starts(rect(-5, -5, 10, 10))).toEqual([[[-5, -5]]]);
    const both = [...rect(-5, -5, 10, 10), ...rect(-20, -2, 40, 4)];
    expect(starts(both)).toEqual([
      [
        [-5, -5],
        [-20, -2],
      ],
      [[-60, -2]],
      [[20, -2]],
    ]);
  });
});

describe("painting a pattern", () => {
  /** A context that makes patterns (the recording fake has none), and the patterns it made. */
  function patterning() {
    const rec = recordingCtx();
    const made: { image: unknown; repetition: string; setTransform: ReturnType<typeof vi.fn> }[] =
      [];
    (rec.ctx as unknown as Record<string, unknown>).createPattern = (
      image: unknown,
      repetition: string,
    ) => {
      const p = { image, repetition, setTransform: vi.fn() };
      made.push(p);
      return p;
    };
    return { rec, made };
  }
  type Layer = { widthPx: number; heightPx: number; rec: RecordingCtx; source: CanvasImageSource };
  function env(pxPerMm = 4, cache?: Map<string, CanvasImageSource>, transientResolution = false) {
    const layers: Layer[] = [];
    return {
      layers,
      env: {
        pxPerMm,
        transientResolution,
        ...(cache ? { layerCache: cache } : {}),
        createLayer: (widthPx: number, heightPx: number) => {
          const rec = recordingCtx();
          const source = { layer: layers.length } as unknown as CanvasImageSource;
          layers.push({ widthPx, heightPx, rec, source });
          return { source, ctx: rec.ctx };
        },
      },
    };
  }
  const of = (rec: RecordingCtx, name: string) => rec.calls.filter(([m]) => m === name);

  it.each([4, 7.3, 11.81])(
    "rasters one tile of whole pixels at %f px/mm and repeats it by exactly one tile",
    (pxPerMm) => {
      const { rec, made } = patterning();
      const { env: e, layers } = env(pxPerMm);
      const op = opOf(pattern({ scale: 15 }));
      drawPattern(rec.ctx, op, e);

      expect(layers).toHaveLength(1);
      const { widthPx, heightPx, source } = layers[0]!;
      expect(Number.isInteger(widthPx) && Number.isInteger(heightPx)).toBe(true);
      expect(widthPx).toBeGreaterThanOrEqual(15 * pxPerMm);
      expect(made[0]).toMatchObject({ image: source, repetition: "repeat" });
      const m = made[0]!.setTransform.mock.calls[0]![0] as Record<string, number>;
      // Repeats after exactly one tile, so neither a gap nor an overlap builds up along the surface.
      expect(m.a! * widthPx).toBeCloseTo(op.tileMm.w, 9);
      expect(m.d! * heightPx).toBeCloseTo(op.tileMm.h, 9);
      expect([m.b, m.c]).toEqual([0, 0]);
      expect([m.e, m.f]).toEqual([-op.tileMm.w / 2, -op.tileMm.h / 2]);
      // No ground: only the tile is painted, the stock shows between the motifs.
      expect(of(rec, "fillRect")).toHaveLength(1);
      expect(rec.sets.fillStyle).toEqual([made[0]]);
    },
  );

  it("keeps the tile until a colour, the size or the drawing changes", () => {
    const cache = new Map<string, CanvasImageSource>();
    const { env: e, layers } = env(4, cache);
    const paint = (op: PatternOp) => drawPattern(patterning().rec.ctx, op, e);
    paint(opOf(pattern()));
    paint(opOf(pattern({ rotationDeg: 45 }))); // a turn uses the same tile
    expect(layers).toHaveLength(1);
    paint(opOf(pattern({ colors: ["#1F4D3A", "#FFFFFF"] })));
    paint(opOf(pattern({ colors: ["#FFFFFF", "#C98D4E"] })));
    paint(opOf(pattern({ scale: 41 })));
    expect(layers).toHaveLength(4);
    const other = "b".repeat(64);
    paint(opOf(pattern({ drawing: other }), front, { [other]: LEAF }));
    expect(layers).toHaveLength(5);
  });

  it("keeps no tile at a passing resolution (a zoom frame)", () => {
    const cache = new Map<string, CanvasImageSource>();
    const { env: e, layers } = env(4, cache, true);
    drawPattern(patterning().rec.ctx, opOf(pattern()), e);
    drawPattern(patterning().rec.ctx, opOf(pattern()), e);
    expect(layers).toHaveLength(2);
    expect(cache.size).toBe(0);
  });

  it("draws cell by cell where the context makes no patterns, each a little past its edges", () => {
    const rec = recordingCtx();
    const op = opOf(pattern());
    drawPattern(rec.ctx, op);
    const cells = tileCells(op.bounds, op.origin, op.tileMm, op.rotationDeg);
    expect(of(rec, "transform")).toHaveLength(cells.length);
    expect(of(rec, "clip")).toHaveLength(cells.length + 1);
    expect(of(rec, "fill")).toHaveLength(op.paths.length * cells.length);
    // The first cell's clip: the 40 × 30 mm tile and 0.3 mm on every side.
    const corners = of(rec, "moveTo").map(([, x, y]) => [x, y]);
    expect(corners).toContainEqual([-20.3, -15.3]);
  });

  it("paints nothing for a drawing the document lacks, and still is one op", () => {
    const op = opOf(pattern(), front, {});
    const rec = recordingCtx();
    drawPattern(rec.ctx, op);
    expect(of(rec, "fill")).toHaveLength(0);
  });

  it("sits under the elements", () => {
    const ops = compose({
      surface: front,
      content: { background: pattern(), elements: [shapeEl("s")] },
      library: LIBRARY,
      target: "print",
      sizer,
      fonts: FONTS,
      measure: fakeMeasure,
    }).map((op) => op.op);
    expect(ops).toEqual(["save", "clip", "pattern", "shape", "restore"]);
  });
});
