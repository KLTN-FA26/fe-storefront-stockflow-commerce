import type { Font } from "fontkit";

type Point = { x: number; y: number };
type RawGlyph = {
  /** Above 0: a drawn glyph; below 0: one composed of others (a letter and its marks). */
  numberOfContours: number;
  points?: Point[];
  components?: { dx: number; dy: number }[];
};

/** The parts of fontkit's WOFF2 font this file works on; its types leave them out. */
type Woff2Font = {
  fvar: { axis: { axisTag: string; minValue: number; defaultValue: number; maxValue: number }[] };
  variationCoords: number[] | null;
  _transformGlyfTable(): void;
  _transformedGlyphs: RawGlyph[];
  _variationProcessor: { transformPoints(glyphId: number, points: Point[]): void } | null;
};

/** A point as fontkit's variation code takes it: a contour of its own, copied before it moves. */
class MovingPoint {
  readonly endContour = true;
  constructor(
    public x = 0,
    public y = 0,
  ) {}
  copy() {
    return new MovingPoint(this.x, this.y);
  }
}

/** Four points every glyph has after its own (its side bearings); the advance comes from HVAR. */
const PHANTOMS = 4;

/**
 * A variable WOFF2 font at one weight.
 *
 * fontkit 2.0.4 cannot do it: `getVariation` reads the unpacked WOFF2 as a plain TTF and every
 * later call throws, and its WOFF2 glyphs are decoded without their variation. So the glyphs are
 * decoded by one font and moved to the weight by a second one, which then hands them out.
 * `open` makes a new font each time: one weight's glyphs must not reach another's.
 */
export function woff2AtWeight(open: () => Font, weight: number): Font {
  const plain = open() as unknown as Woff2Font;
  plain._transformGlyfTable();

  const font = open();
  const varied = font as unknown as Woff2Font;
  varied.variationCoords = varied.fvar.axis.map((axis) =>
    axis.axisTag.trim() === "wght"
      ? Math.max(axis.minValue, Math.min(axis.maxValue, weight))
      : axis.defaultValue,
  );
  const processor = varied._variationProcessor;
  plain._transformedGlyphs.forEach((glyph, id) => {
    // A composed glyph moves its parts, a drawn one its points.
    const parts = glyph.components ?? [];
    const own =
      glyph.numberOfContours < 0
        ? parts.map((part) => new MovingPoint(part.dx, part.dy))
        : (glyph.points ?? []);
    if (own.length === 0) return;
    processor?.transformPoints(id, [
      ...own,
      ...Array.from({ length: PHANTOMS }, () => new MovingPoint()),
    ]);
    if (glyph.numberOfContours < 0) {
      own.forEach((moved, i) => Object.assign(parts[i] ?? {}, { dx: moved.x, dy: moved.y }));
    }
  });
  varied._transformedGlyphs = plain._transformedGlyphs;
  return font;
}
