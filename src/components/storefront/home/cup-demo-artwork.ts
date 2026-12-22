import { BRAND } from "@/constants/brand";

import { CUP_INKS, drawCupArtwork, loadCupFace, type CupInk, type Edition } from "../cup-print";
import type { Print } from "../cup-print/artwork";

/**
 * What is printed on everything these pages show: the cup, its flat piece, the blanks at the press, the products. The
 * drawing itself is `cup-print`; here are the name, the inks on offer and the season.
 */

/** The season's print comes first and is the one a visitor meets. After the holidays: `"thuong"`. */
export const SEASON: Edition = "noel";

export const INKS: readonly CupInk[] =
  (SEASON as Edition) === "thuong" ? CUP_INKS.thuong : [...CUP_INKS[SEASON], ...CUP_INKS.thuong];
/** How many of them, from the first, are the season's own; the others print the everyday edition. */
export const SEASONAL = INKS.length - CUP_INKS.thuong.length;

/**
 * Up to six of these inks that are told apart at the size of a dot, for a sample of how many colours a print has: the
 * two of the cup a visitor meets first, then a light and a deep one in turn.
 */
export const INK_DOTS: readonly string[] = [
  ...new Set([
    INKS[0]!.colour,
    INKS[0]!.second,
    ...CUP_INKS.thuong.map((ink, index) => (index % 2 ? ink.colour : ink.second)),
    ...INKS.map((ink) => ink.colour),
  ]),
].slice(0, 6);

export const inkCalled = (name: string): CupInk =>
  INKS.find((ink) => ink.name === name) ?? INKS[0]!;

/** The name everything carries until the visitor types another, and again once the field is left empty. */
export const DEFAULT_NAME = `${BRAND.wordmark.primary}${BRAND.wordmark.accent}`;
export const NAME_MAX = 24;

/** Width : height of the wall of the photographed cup, unrolled: its middle circumference by its slant. */
export const ARTWORK_ASPECT = 2.106;

/** The name is never drawn in a stand-in face: wait for this before the first drawing. */
export const loadArtwork = loadCupFace;

/** Draws the print of `ink` with the name into `canvas`, filling it; clear where the material shows. */
export function drawArtwork(canvas: HTMLCanvasElement, ink: string, text: string, print?: Print) {
  const everyday = CUP_INKS.thuong.some((each) => each.colour === ink);
  drawCupArtwork(canvas, ink, text, everyday ? "thuong" : SEASON, print);
}
