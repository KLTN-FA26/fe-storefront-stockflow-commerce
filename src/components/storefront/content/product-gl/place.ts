import { PRODUCT_LOOKS } from "@/components/storefront/home/data/product-looks";
import { drawPrinted, PICTURE, type Artwork } from "@/components/storefront/home/showcase-print";
import type { ProductCode } from "@/content/pages/products";

import { follow, run } from "./damped";
import { TALL, type Next, type Textures } from "./renderer";

import type { Print } from "./goods";

/** How far a cup goes round, in turns, for the pointer from side to side. */
const POINTED = 0.22;
/** How much brighter a bag is where the light lies on it. */
const SHEEN = 0.13;
/** No canvas is drawn finer than this across, so a frame stays cheap on any screen. */
const MOST = 1080;
/** How long the press takes down one wall, in seconds: six of them and the pause before them stay under two. */
const PASS = 0.26;
/** How much of the wall is bare between the print that goes and the one that comes. */
const GAP = 0.1;

export interface Product {
  code: ProductCode;
  /** Its photograph, bare. */
  src: string;
  /** 0 to 1: how far the print is out of its place, and how far the wall has given. */
  slip: number;
  dent: number;
  /** What the picture under the canvas shows: a print, or the bare product. */
  under: Print | null;
}

/** The canvas the press is at: no other is drawn in the same frame. */
let printing: HTMLCanvasElement | null = null;

/** One place of a page that shows a product: its canvas, the print it wears, and how it stands to the pointer. */
export class Place {
  /** In the window. */
  seen = false;
  /** There is something to draw; until then the picture under the canvas is all there is. */
  open = false;
  /** What it wears, by its key; `null` while nothing is drawn. */
  worn: string | null = null;
  wanted: Print | null;
  private made: Textures | null = null;
  private next: Next | null = null;
  private readonly pose = { turn: 0, lamp: 0, at: 0.5 };
  private readonly goal = { turn: 0, lamp: 0, at: 0.5 };

  constructor(
    private readonly canvas: HTMLCanvasElement,
    /** What the pointer turns it from. */
    private readonly region: HTMLElement,
    readonly product: Product,
    /** Called when the browser has taken away what it was drawn from. */
    private readonly lost: () => void,
  ) {
    this.wanted = product.under;
  }

  /** Until the picture under the canvas is whole, where that is printed as the page opens (products/shelf.module.css). */
  opened() {
    const running = this.region.getAnimations({ subtree: true });
    return Promise.allSettled(running.map(({ finished }) => finished));
  }

  /** Draws it in what it is to wear, at once. */
  wear(made: Textures, key: string) {
    this.made = made;
    this.worn = key;
    this.size();
    this.draw();
    this.canvas.dataset.drawn = "";
  }

  /** Has the press go down its wall once: the print it wears goes, `art` comes. */
  print(art: WebGLTexture, key: string): Promise<void> {
    const { made } = this;
    if (!made) return Promise.resolve();
    printing = this.canvas;
    let way = 0;
    return new Promise((done) => {
      run((seconds) => {
        // The page was left, or the surface lost: there is nothing to print any more.
        way = this.made ? Math.min(1, way + seconds / PASS) : 1;
        const gone = (1 + GAP) * way * way * (3 - 2 * way);
        this.next = way < 1 ? { art, laid: [gone - GAP, gone] } : null;
        if (way === 1 && this.made === made) [made.art, this.worn] = [art, key];
        this.draw();
        if (way < 1) return true;
        printing = null;
        done();
        return false;
      });
    });
  }

  /** The same without WebGL, by the home page's still drawing. */
  paint(photo: CanvasImageSource, art: Artwork, key: string) {
    this.worn = key;
    this.canvas.width = PICTURE.width;
    this.canvas.height = PICTURE.height + PICTURE.floor;
    drawPrinted(this.canvas, photo, PRODUCT_LOOKS[this.product.code]!, art);
    this.canvas.dataset.drawn = "";
  }

  /** The pointer stands over it, `across` it from 0 to 1. */
  point(across: number) {
    if (PRODUCT_LOOKS[this.product.code]!.shape === "CUP")
      this.goal.turn = -(across - 0.5) * POINTED;
    else [this.goal.at, this.goal.lamp] = [across, SHEEN];
    this.wake();
  }

  leave() {
    this.goal.turn = this.goal.lamp = 0;
    this.wake();
  }

  /** The page is left: what it was drawn from is freed. */
  close() {
    this.made = null;
  }

  /** The canvas has another size on the screen. */
  fit() {
    if (this.size()) this.draw();
  }

  private wake() {
    if (this.made) run(this.step);
  }

  private readonly step = (seconds: number): boolean => {
    if (!this.seen || !this.made) return false;
    if (printing && printing !== this.canvas) return true;
    const { pose, goal } = this;
    pose.turn = follow(pose.turn, goal.turn, seconds);
    pose.lamp = follow(pose.lamp, goal.lamp, seconds);
    pose.at = follow(pose.at, goal.at, seconds);
    if (!printing) this.draw();
    return pose.turn !== goal.turn || pose.lamp !== goal.lamp || pose.at !== goal.at;
  };

  private size(): boolean {
    const wide = Math.min(MOST, Math.round(this.canvas.clientWidth * devicePixelRatio));
    if (!this.made || !wide || wide === this.canvas.width) return false;
    this.canvas.width = wide;
    this.canvas.height = Math.round(wide * (PICTURE.height / PICTURE.width) * TALL);
    return true;
  }

  private draw() {
    const { made, pose, next, product } = this;
    if (!made) return;
    if (made.by.lost) {
      // Its pictures went with the surface: what is drawn stays until they are there again.
      this.made = this.worn = null;
      return this.lost();
    }
    const { code, slip, dent } = product;
    const now = { turn: pose.turn, slip, dent, lamp: [pose.at, pose.lamp] as const, next };
    made.by.draw(this.canvas, code, made, now, "dry");
  }
}
