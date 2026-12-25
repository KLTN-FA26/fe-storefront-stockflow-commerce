import { type Edge, fieldBetween, polygon } from "./curves";

/**
 * The order's time as one thick band of paper the ink left bare. It runs through the window from edge to edge, parted by
 * a seam wherever another stretch begins; at the delivery it swells into a hill, as the print's own lines do over their
 * crest, and a line of ink parts the hill's top from it: the short piece ends there, the band runs on. Across,
 * hundredths of the page's column; down, hundredths of the figures' type size, from the upper edge of the band.
 */
export const STRETCHES = [0, 27.5, 55] as const;
/** Each seam stands this far before the words of its stretch, so the words keep to the column. */
const BEFORE = 1.5;
/** Half a seam. */
const HALF = 0.33;

/** Beyond the column at either side, further than the edge of any window. */
const FROM = -100;
const TO = 200;

const THICK = 112;
const HILL = { peak: STRETCHES[2] + 4, wide: 66, high: 143 };
/** The line of ink between the hill's top and the band, as wide as a seam; and how far the band swells into the hill. */
const LINE = 6;
const SWELL = 6;

const wave = (x: number, from: number, long: number) => Math.cos(((x - from) / long) * 2 * Math.PI);

/** The crest of the print (cup-print/artwork.ts), from one valley to the next: 1 on its top, 0 in the valleys. */
const hill: Edge = (x) => {
  const turn = ((x - HILL.peak) / HILL.wide) * 2 * Math.PI;
  return Math.abs(turn) >= Math.PI ? 0 : (1 + Math.cos(turn + 0.42 * Math.sin(turn))) / 2;
};
const upper: Edge = (x) => 4 * wave(x, 10, 120);
const crest: Edge = (x) => upper(x) - HILL.high * hill(x);
const under: Edge = (x) => upper(x) - SWELL * hill(x);
const lower: Edge = (x) => THICK + 4.5 * (1 - wave(x, 8, 125));
const parting: Edge = (x) => under(x) - LINE;

const [signing, production, delivery] = STRETCHES.map((x) => x - BEFORE) as [
  number,
  number,
  number,
];

/** Where the hill has come down to the line of ink. */
function hillEnd(): number {
  let x = HILL.peak;
  while (crest(x) < parting(x)) x += 0.05;
  return x;
}

/** Straight through the band, hill and all. */
const seam = (x: number) => {
  const [from, to] = [crest(x + HALF) - 4, lower(x) + 4];
  return polygon([
    [x - HALF, from],
    [x + HALF, from],
    [x + HALF, to],
    [x - HALF, to],
  ]);
};

const TOP = -160;
const BOTTOM = 140;

export const ORDER_BAND = {
  viewBox: `${FROM} ${TOP} ${TO - FROM} ${BOTTOM - TOP}`,
  /** Its place in a box as wide as the column that begins at the band's upper edge and has the figures' type size. */
  place: {
    left: `${FROM}%`,
    width: `${TO - FROM}%`,
    top: `${TOP / 100}em`,
    height: `${(BOTTOM - TOP) / 100}em`,
  },
  paper: [
    fieldBetween(crest, lower, FROM, delivery + 0.1),
    fieldBetween(under, lower, delivery - 0.1, TO),
    fieldBetween(crest, parting, delivery - 0.1, hillEnd()),
  ],
  seams: [signing, production, delivery].map(seam),
} as const;
