import { newShapeElement } from "../engine/document/library";
import { PLACEHOLDERS } from "../engine/document/placeholders";
import {
  PATTERN_TILE_MM,
  type Background,
  type DesignElement,
  type Hex,
  type ImageElement,
  type SurfaceContent,
  type TextElement,
} from "../engine/document/schema";
import { placeOffset } from "../engine/geometry/group";
import { ptToMm, pxToMm } from "../engine/geometry/units";
import type { FontRegistry, TextMeasurer } from "../engine/render/fonts";
import { layoutText } from "../engine/render/text-layout";
import type { PrintSurface } from "../engine/surfaces";
import { ART_RATIO, type ArtBook, type ArtId } from "./art";
import { standingRow, type Cell, type SampleProduct } from "./cells";
import type { Piece } from "./looks";
import { coloursOf, inkIn, type Palette } from "./palettes";
import type { Sample } from "./samples";
import { FACES, lineWidth, setIn, styleOf, usable, type Typeface } from "./typefaces";
import { setWords, type SetPart, type Zone } from "./words";

/** The customer's logo as it is stored with the design. */
export type SampleLogo = {
  assetId: string;
  originalName: string;
  widthPx: number;
  heightPx: number;
};
export type SampleWords = { name: string; line: string; logo: SampleLogo | null };

export type SampleSetting = SampleProduct & {
  fonts: FontRegistry;
  measure: TextMeasurer;
  /** The codes of the fonts this product may be set in. */
  fontCodes: readonly string[];
  art: ArtBook;
  newId(): string;
};

/** What stands where the customer has given neither a name nor a logo. */
export const NO_NAME = PLACEHOLDERS.name;
/** The names of the layers the customer's words and logo are in: new ones find the old ones by them. */
export const NAME_LAYER = "Tên quán";
export const LINE_LAYER = "Dòng nhỏ";
export const LOGO_LAYER = "Logo";

export const LEAST_PT = 6;
export const MOST_PT = 200;

/** A little under what its pixels allow: bent round a cup a picture is stretched. */
const PIXELS_LEFT = 0.96;

/** One sample in one palette with one customer's words. */
export type Laying = {
  sample: Sample;
  words: SampleWords;
  palette: Palette;
  setting: SampleSetting;
};
type Hand = Laying & { surface: PrintSurface };
type Spot = { u: number; v: number };
type Picture = Extract<SetPart, { heightMm: number }>;
type Text = Extract<SetPart, { content: string }>;

const upright = (at: Spot) => ({ ...at, rotationDeg: 0, scale: 1 });
const common = (name: string) => ({ name, hidden: false, locked: false, opacity: 1 });
/** On a cup's wall everything goes round it. */
const bentOn = ({ kind }: PrintSurface) => (kind === "sector" ? ({ wrap: true } as const) : {});

function shapeOf(
  { setting: { art, newId }, surface }: Hand,
  id: ArtId,
  widthMm: number,
  at: Spot,
  colors: Hex[],
): DesignElement[] {
  const drawn = art.get(id);
  if (!drawn) return [];
  const { key: drawingKey, drawing } = drawn;
  const placement = upright(at);
  return [
    newShapeElement({
      id: newId(),
      drawingKey,
      drawing,
      colors,
      widthMm,
      placement,
      ...bentOn(surface),
    }),
  ];
}

function rowOf(hand: Hand, cell: Cell, art: ArtId, count: number): DesignElement[] {
  const { width, v } = standingRow(cell, ART_RATIO[art], count);
  const colours = coloursOf(art, hand.palette);
  return Array.from({ length: count }, (_, i) => {
    const u = cell.u + (i - (count - 1) / 2) * (cell.span / count);
    return shapeOf(hand, art, width, { u, v }, colours);
  }).flat();
}

const logoOf = (logo: SampleLogo, part: Picture, at: Spot, id: string): ImageElement => ({
  id,
  type: "image",
  ...common(LOGO_LAYER),
  placement: upright(at),
  assetId: logo.assetId,
  naturalWidthPx: logo.widthPx,
  naturalHeightPx: logo.heightPx,
  widthMm: part.widthMm,
  heightMm: part.heightMm,
  flipX: false,
  flipY: false,
});

/** `size` to a tenth of a point, never larger than what was fitted. */
export const roundedPt = (size: number) =>
  Math.min(MOST_PT, Math.max(LEAST_PT, Math.floor(size * 10 + 1e-6) / 10));

const textOf = (
  { part, content, face, sizeMm }: Text,
  color: Hex,
  id: string,
): Omit<TextElement, "placement"> => {
  const style = styleOf(face, sizeMm);
  const name = part === "name" ? NAME_LAYER : LINE_LAYER;
  return {
    id,
    type: "text",
    ...common(name),
    content,
    color,
    ...style,
    sizePt: roundedPt(style.sizePt),
  };
};

/** The words of the sample set in `zone`. */
function partsIn(zone: Zone, say: ArtId | undefined, { sample, words, setting }: Hand): SetPart[] {
  const { fontCodes, fonts, measure, option, template } = setting;
  const face = usable(sample.face, fontCodes, fonts);
  const small = usable(FACES.sans, fontCodes, fonts);
  if (!face || !small) return [];
  const { name, line, logo } = words;
  const known = new Map<string, number>();
  const widthOf = (text: string, how: Typeface) => {
    const key = `${how.code}|${text}`;
    const width = known.get(key) ?? lineWidth(text, how, { fonts, measure });
    known.set(key, width);
    return width;
  };
  return setWords(
    {
      name: setIn(face, name.trim() || (logo ? "" : NO_NAME)),
      line: line.trim(),
      say: say ? ART_RATIO[say] : null,
      logo: logo && {
        ratio: logo.heightPx / logo.widthPx,
        mostMm: PIXELS_LEFT * pxToMm(logo.widthPx, template.minDpi),
      },
      face,
      small,
      leastMm: ptToMm(Math.max(LEAST_PT, option?.minTextPt ?? 0)),
      mostMm: ptToMm(MOST_PT),
      widthOf,
    },
    zone,
  );
}

function wordsOf(
  hand: Hand,
  cell: Cell,
  { zone, y, say: withSay }: Extract<Piece, { piece: "words" }>,
): DesignElement[] {
  const { sample, words, palette, surface, setting } = hand;
  const { fonts, measure, newId } = setting;
  const say = withSay ? sample.say : undefined;
  const parts = partsIn(zone, say, hand);
  const below = (down: number) => placeOffset(surface, cell, { x: 0, y: y + down });
  // The name and the line under it are taken hold of together.
  const texts = parts.filter(({ part }) => part === "name" || part === "line");
  const together = texts.length > 1 ? { groupId: newId() } : {};
  return parts.flatMap((part): DesignElement[] => {
    switch (part.part) {
      case "say":
        return say ? shapeOf(hand, say, part.widthMm, below(part.y), coloursOf(say, palette)) : [];
      case "logo":
        return words.logo
          ? [{ ...logoOf(words.logo, part, below(part.y), newId()), ...bentOn(surface) }]
          : [];
      case "name":
      case "line": {
        const text = textOf(part, inkIn(palette, sample.inks?.[part.part] ?? "B"), newId());
        // Where the box stands whose first line has the baseline that was asked for.
        const [first] = layoutText({ ...text, placement: upright(cell) }, fonts, measure).lines;
        const placement = upright(below(part.baseline - (first?.baselineMm ?? 0)));
        return [{ ...text, ...bentOn(surface), ...together, placement }];
      }
    }
  });
}

/** Puts the pieces of a sample on one face, the lowest first. */
export function drawnOn(
  surface: PrintSurface,
  cells: readonly { cell: Cell; pieces: readonly Piece[] }[],
  laying: Laying,
): SurfaceContent {
  const hand: Hand = { ...laying, surface };
  const { palette, setting } = laying;
  let background: Background = { kind: "none" };
  const elements = cells.flatMap(({ cell, pieces }) =>
    pieces.flatMap((piece): DesignElement[] => {
      switch (piece.piece) {
        case "pattern": {
          const drawing = setting.art.get(piece.art)?.key;
          const colors = coloursOf(piece.art, palette);
          const { min, max } = PATTERN_TILE_MM;
          const scale = Math.min(max, Math.max(min, piece.tileMm));
          if (drawing) background = { kind: "pattern", drawing, colors, scale, rotationDeg: 0 };
          return [];
        }
        case "drawing": {
          const at = placeOffset(surface, cell, { x: 0, y: piece.y });
          const colours = coloursOf(piece.art, palette, piece.inks);
          return shapeOf(hand, piece.art, piece.widthMm, at, colours);
        }
        case "row":
          return rowOf(hand, cell, piece.art, piece.count);
        case "words":
          return wordsOf(hand, cell, piece);
      }
    }),
  );
  return { background, elements };
}
