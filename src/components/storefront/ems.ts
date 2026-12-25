import type { CSSProperties } from "react";

/** Hundredths of an em, and the letters of IBM Plex Sans SemiBold that have it; all measured in the browser. */
type Table = readonly (readonly [number, string])[];

/** A letter's width; a mark over it adds none. */
const ADVANCES: Table = [
  [24, " '"],
  [29, "ijl.,"],
  [34, "()"],
  [37, "frt"],
  [41, "I-"],
  [51, "csvyz"],
  [55, "agkxJL"],
  [57, "eoFT"],
  [60, "bdhnpquđEZS0123456789"],
  [65, "ABCPRVXY"],
  [70, "DĐGHKNOQU&"],
  [82, "wM"],
  [92, "mW@"],
];

/** What a letter keeps free on its left and on its right: seen once a word is as large as a window. */
const LEFT: Table = [
  [0, "ĐYvy"],
  [2, "3ATVXgstx"],
  [3, "01489Sacdđeoq"],
  [5, "2567CGIOQ"],
  [6, "bhiklmnpru"],
  [8, "BDHKLMNPRU"],
];
const RIGHT: Table = [
  [0, "gk"],
  [1, "KVXYcđlvxy"],
  [2, "1ALTr"],
  [3, "CPaeost"],
  [4, "045689BOQRbp"],
  [5, "27DĐIS"],
  [6, "Uhimn"],
  [7, "3Gdqu"],
  [8, "HMN"],
];

const read = (table: Table) =>
  new Map(
    table.flatMap(([value, letters]) =>
      Array.from(letters, (letter) => [letter, value / 100] as const),
    ),
  );
const [advanceOf, leftOf, rightOf] = [read(ADVANCES), read(LEFT), read(RIGHT)];

const lettersOf = (text: string) => Array.from(text.normalize("NFD").replace(/\p{M}/gu, ""));

/** How wide a line set in the site's semibold is, in ems: what a name is divided by to fill a given width. */
export const emsOf = (text: string) =>
  lettersOf(text).reduce((sum, letter) => sum + (advanceOf.get(letter) ?? 0.6), 0);

/** Letters with two marks above them: a large line needs more room over them. */
const STACKED = /[ấầẩẫắằẳẵếềểễốồổỗ]/i;
export const isStacked = (text: string) => STACKED.test(text);

/** What a line keeps free before its first letter and after its last, in ems. */
export const marginsOf = (text: string) => {
  const letters = lettersOf(text);
  return { left: leftOf.get(letters[0] ?? "") ?? 0, right: rightOf.get(letters.at(-1) ?? "") ?? 0 };
};

/** A very large word stands on the edge of its column by its ink, as the small lines under it seem to. */
export const flush = (text: string): CSSProperties => ({
  marginLeft: `${-marginsOf(text).left}em`,
});
