import type { ProductFamily } from "../product-family";
import type { DrawnPieceDto, SampleDto } from "../schemas-sample";
import { ratioOf, type Art } from "./art";
import { labelsOf } from "./labels";
import { banded, labelled, ringed, standing, worded, type Look } from "./looks";
import type { Ink, Palette } from "./palettes";
import type { LaidTemplate } from "./template-texts";
import { FACES, type Typeface } from "./typefaces";

/** A finished design the customer puts their own name on. */
export type Sample = {
  id: string;
  name: string;
  layout: SampleDto["layout"];
  look: Look;
  /** Its own colours ("Màu gốc"). */
  colours: Palette;
  face: Typeface;
  /**
   * What it says besides the name: a word group drawn by hand, a small picture over the name, or a text template with
   * what each of its colours is.
   */
  say: { art: Art; isSmall: boolean } | { text: LaidTemplate; inks: readonly Ink[] } | null;
  /** The inks of the name and of the small line. */
  inks: { name: Ink; line: Ink };
  /** Where it stands among the samples of each kind of product, the lowest first; not offered for the others. */
  places: Readonly<Partial<Record<ProductFamily, number>>>;
};

const artOf = ({ name, inks, drawingKey, width, height, room }: DrawnPieceDto): Art => ({
  key: drawingKey,
  name,
  ratio: ratioOf({ width, height }),
  inks,
  ...(room ? { room } : {}),
});

/** How the sample is laid out; null when a piece its layout cannot do without is missing. */
function lookOf(dto: SampleDto): Look | null {
  const all = (role: DrawnPieceDto["role"]) =>
    dto.pieces.flatMap((piece) =>
      piece.role === role && "drawingKey" in piece ? [artOf(piece)] : [],
    );
  const [ground] = all("GROUND");
  switch (dto.layout) {
    case "LABEL": {
      const labels = labelsOf(dto.labelStyle ?? "ROUND", [
        dto.labelFill ?? "PAPER",
        dto.labelLine ?? "B",
      ]);
      return ground ? labelled({ ground, frames: all("FRAME"), labels }) : null;
    }
    case "RING": {
      const [ring] = all("RING");
      return ring ? ringed(ring) : null;
    }
    case "STAND": {
      const arts = all("STAND");
      return arts.length > 0 ? standing(arts, dto.spaced) : null;
    }
    case "BAND": {
      const [band] = all("BAND");
      return band && ground ? banded(band, ground) : null;
    }
    case "WORDS":
      return worded(ground);
  }
}

function sayOf({ pieces, saySmall: isSmall }: SampleDto): Sample["say"] {
  const say = pieces.find(({ role }) => role === "SAY");
  if (!say) return null;
  if ("drawingKey" in say) return { art: artOf(say), isSmall };
  return { text: { name: say.name, parts: say.text.parts }, inks: say.inks };
}

function read(dto: SampleDto): Sample | null {
  const look = lookOf(dto);
  if (!look) return null;
  const { id, name, colours, face, nameInk, lineInk, placements } = dto;
  const { CUP: cup, BOWL: bowl, BOX: box, BAG: bag } = placements;
  const places = Object.entries({ cup, bowl, box, bag }).filter(([, at]) => at != null);
  return {
    id,
    name,
    layout: dto.layout,
    look,
    colours,
    face: FACES[face],
    say: sayOf(dto),
    inks: { name: nameInk, line: lineInk },
    places: Object.fromEntries(places),
  };
}

const known = new WeakMap<SampleDto, Sample | null>();

/**
 * The samples of `dtos`. The same one for the same entry: reading the library again must neither draw every thumbnail
 * anew nor lose the sample the customer has just pressed.
 */
export const samplesOf = (dtos: readonly SampleDto[]): Sample[] =>
  dtos.flatMap((dto) => {
    const before = known.get(dto);
    const sample = before === undefined ? read(dto) : before;
    known.set(dto, sample);
    return sample ? [sample] : [];
  });
