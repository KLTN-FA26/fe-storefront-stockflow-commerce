import { follow, run } from "@/components/storefront/content/product-gl/damped";
import {
  ARTWORK_ASPECT,
  drawArtwork,
  loadArtwork,
} from "@/components/storefront/home/cup-demo-artwork";
import { LANDING_ASSETS, PRINT_ZONES } from "@/components/storefront/home/data/landing-assets";
import { bendBand } from "@/components/storefront/home/journey/cup-composite";

/** The picture the cup is drawn as; the photograph's own shape. */
export const CUP_PICTURE = { width: 1200, height: 1500 } as const;

export interface CupPrint {
  /** The ink's colour. */
  ink: string;
  /** The name on it. */
  text: string;
}

export interface Cup {
  /** Another print: it is on the far side of the cup, which is turned half round to it. */
  wear(print: CupPrint): void;
  /** Once about itself. */
  round(): void;
  /** A little to the side, after a pointer: -0.5 at the cup's left edge, 0.5 at its right, 0 to the front again. */
  aim(across: number): void;
  free(): void;
}

/** The print goes a hair past the wall and is cut by the cup's own outline: no bare paper is left along the sides. */
const PAST = 0.003;
const { halfTop, halfBottom } = PRINT_ZONES.cup;
const WALL = { ...PRINT_ZONES.cup, halfTop: halfTop + PAST, halfBottom: halfBottom + PAST };
/** Photographed in a dim room, its paper is grey on a flat ink. This much more light (0 to 1) makes it paper again. */
const LAMP = 0.55;
/** The print unrolled: as fine as the lettering needs on a large screen. */
const BAND = { width: 2940, height: Math.round(2940 / ARTWORK_ASPECT) } as const;
/** Seconds for once round; half of the way takes a little more than half of them. */
const ROUND = 2.6;
const HALF = 1.6;
/** How far it goes after the pointer, from side to side, in turns. */
const POINTED = 0.22;

type Size = { width: number; height: number };
const sheetOf = ({ width, height }: Size) => {
  const sheet = document.createElement("canvas");
  sheet.width = width;
  sheet.height = height;
  const ctx = sheet.getContext("2d");
  if (!ctx) throw new Error("No canvas to draw the cup on");
  return ctx;
};

async function litPhotograph(): Promise<HTMLCanvasElement> {
  const photo = new Image();
  photo.src = LANDING_ASSETS.C1.src;
  await photo.decode();
  const { width, height } = CUP_PICTURE;
  const lit = sheetOf(CUP_PICTURE);
  lit.imageSmoothingQuality = "high";
  lit.drawImage(photo, 0, 0, width, height);
  lit.globalCompositeOperation = "screen";
  lit.globalAlpha = LAMP;
  lit.drawImage(photo, 0, 0, width, height);
  return lit.canvas;
}

/**
 * The visitor's cup, drawn into `canvas`, with `first` on it from the start. The two halves of its wall are two fronts:
 * a new print is laid on the one that is turned away. With reduced motion nothing turns, the new print is there at once.
 * `turned`: how far round it is first drawn, in turns.
 */
export async function cupOn(canvas: HTMLCanvasElement, first: CupPrint, turned = 0): Promise<Cup> {
  const paper = canvas.getContext("2d");
  if (!paper) throw new Error("No canvas to draw the cup on");
  const still = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
  const [photo] = await Promise.all([litPhotograph(), loadArtwork()]);
  const { width, height } = CUP_PICTURE;
  const wall = sheetOf(CUP_PICTURE);
  wall.imageSmoothingQuality = "high";
  const band = sheetOf(BAND);

  let worn = first;
  /** Which half of the band is in front. */
  let front: 0 | 1 = 0;
  let turn: { far: number; lasts: number; gone: number } | null = null;
  let aimed = 0;
  let goal = 0;
  let next: CupPrint | null = null;
  let stop = () => {};

  /** On one half of the band, or on all of it. */
  const lay = ({ ink, text }: CupPrint, half?: 0 | 1) => {
    const art = sheetOf(BAND);
    drawArtwork(art.canvas, ink, text);
    // It is multiplied into the paper: white is no ink.
    art.globalCompositeOperation = "destination-over";
    art.fillStyle = "white";
    art.fillRect(0, 0, BAND.width, BAND.height);
    const from = half ? BAND.width / 2 : 0;
    const wide = half === undefined ? BAND.width : BAND.width / 2;
    band.drawImage(art.canvas, from, 0, wide, BAND.height, from, 0, wide, BAND.height);
  };
  const draw = (round: number) => {
    wall.globalCompositeOperation = "source-over";
    wall.clearRect(0, 0, width, height);
    bendBand(wall, band.canvas, WALL, width, height, -(((round % 1) + 1) % 1));
    // The bare wall makes room for the printed one: laid over it, its paper would shine through along the outline.
    paper.globalCompositeOperation = "source-over";
    paper.clearRect(0, 0, width, height);
    paper.drawImage(photo, 0, 0);
    paper.globalCompositeOperation = "destination-out";
    paper.drawImage(wall.canvas, 0, 0);
    // The photograph's light and fibre on the ink, and its outline round it.
    wall.globalCompositeOperation = "multiply";
    wall.drawImage(photo, 0, 0);
    wall.globalCompositeOperation = "destination-in";
    wall.drawImage(photo, 0, 0);
    paper.globalCompositeOperation = "source-over";
    paper.drawImage(wall.canvas, 0, 0);
  };
  const step = (seconds: number): boolean => {
    aimed = follow(aimed, goal, seconds);
    let left = 0;
    if (turn) {
      turn.gone += seconds;
      const along = Math.min(1, turn.gone / turn.lasts);
      // Set going and brought to rest by hand.
      left = turn.far * ((1 + Math.cos(Math.PI * along)) / 2);
      if (along === 1) turn = null;
    }
    draw(front / 2 - left + aimed);
    if (!turn && next) {
      const print = next;
      next = null;
      wear(print);
    }
    return turn !== null || aimed !== goal;
  };
  const wake = () => {
    stop = run(step);
  };
  const same = (a: CupPrint, b: CupPrint) => a.ink === b.ink && a.text === b.text;
  function wear(print: CupPrint) {
    if (same(print, next ?? worn)) return;
    if (turn) {
      next = print;
      return;
    }
    front = front ? 0 : 1;
    lay(print, front);
    worn = print;
    if (still) return draw(front / 2);
    turn = { far: 0.5, lasts: HALF, gone: 0 };
    wake();
  }

  lay(first);
  draw(turned);
  canvas.dataset.drawn = "";
  return {
    wear,
    round() {
      if (still || turn) return;
      lay(worn, front ? 0 : 1);
      turn = { far: 1, lasts: ROUND, gone: 0 };
      wake();
    },
    aim(across) {
      if (still) return;
      goal = -across * POINTED;
      wake();
    },
    free: () => stop(),
  };
}
