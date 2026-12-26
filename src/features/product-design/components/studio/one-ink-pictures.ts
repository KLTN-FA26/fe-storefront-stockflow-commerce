import {
  finish,
  hexReadsWhite,
  INK_AMOUNT,
  layInk,
  madeHere,
  originalAssetId,
  readPicture,
  readTones,
  rgbOf,
  startSetting,
  type Hex,
  type ImageCache,
  type ImageElement,
  type OneInkSetting,
  type ToneMap,
} from "../../engine";
import { canvasWith, pixelsOf } from "./pixel-canvas";

/** The longest side of a picture made while the slider moves: one setting then takes about a frame. */
const MAX_EDGE = 1024;
/** A small logo is read enlarged, so that its edges come out round. */
export const MAX_ENLARGED = 3;
/** What kind of picture it is shows on a copy this large. */
const KIND_EDGE = 512;
/** Kept of each (a reading is 5 MB, a picture 4 MB): enough to go up and down the slider on a face of images. */
const READINGS_KEPT = 4;
const PICTURES_KEPT = 16;

/** The `most` values asked for last, by key. */
class Recent<T> {
  private readonly kept = new Map<string, T>();

  constructor(private readonly most: number) {}

  /** The value of `key`, made when it is not kept; one that cannot be made yet is asked for again. */
  get(key: string, make: () => T | undefined): T | undefined {
    const value = this.kept.get(key) ?? make();
    if (value === undefined) return undefined;
    this.kept.delete(key);
    this.kept.set(key, value);
    for (const old of this.kept.keys()) {
      if (this.kept.size <= this.most) break;
      this.kept.delete(old);
    }
    return value;
  }
}

type Picture = CanvasImageSource & { width: number; height: number };
type Start = Omit<OneInkSetting, "color">;

const hasSize = (image: CanvasImageSource): image is Picture =>
  "width" in image && typeof image.width === "number" && image.width > 0;

/**
 * Images in one ink made in this browser from their screen copies: what the views show while the setting changes, until
 * the file the design prints from is stored (`OneInkFiles`).
 */
export class OneInkPictures {
  private readonly readings = new Recent<ToneMap>(READINGS_KEPT);
  private readonly pictures = new Recent<CanvasImageSource>(PICTURES_KEPT);
  private readonly starts = new Map<string, Start>();

  constructor(private readonly images: Pick<ImageCache, "get">) {}

  /** The picture of a `drawnAssetId`; `undefined` while its source is not decoded. */
  get(id: string): CanvasImageSource | undefined {
    const setting = madeHere(id);
    if (!setting) return undefined;
    return this.pictures.get(id, () => {
      const tones = this.read(setting.assetId, setting.photo);
      return tones && canvasWith(finish(layInk(tones, setting, rgbOf(setting.color))));
    });
  }

  /** How `el` starts in one ink, printed in `color`: so that what it shows is seen before the slider is touched. */
  settingOf(el: ImageElement, color: Hex): OneInkSetting {
    const start = this.startOf(originalAssetId(el)) ?? {
      amount: INK_AMOUNT.default,
      inverse: false,
      photo: el.tone === "continuous",
    };
    // White stands for the light of a photograph, never for its shadows.
    return { ...start, color, inverse: start.photo ? hexReadsWhite(color) : start.inverse };
  }

  private startOf(assetId: string): Start | undefined {
    const known = this.starts.get(assetId);
    if (known) return known;
    const small = this.pixels(assetId, KIND_EDGE, 1);
    const kind = small && readPicture(small);
    const tones = kind && this.read(assetId, kind.photo);
    if (!tones) return undefined;
    const start = { ...startSetting(tones, kind, small), photo: kind.photo };
    this.starts.set(assetId, start);
    return start;
  }

  private read(assetId: string, photo: boolean) {
    return this.readings.get(`${assetId}|${photo}`, () => {
      const image = this.pixels(assetId, MAX_EDGE, MAX_ENLARGED);
      return image && finish(readTones(image, photo));
    });
  }

  private pixels(assetId: string, maxEdge: number, maxScale: number) {
    const image = this.images.get(assetId, "proxy");
    if (!image || !hasSize(image)) return undefined;
    try {
      return pixelsOf(image, Math.min(maxScale, maxEdge / Math.max(image.width, image.height)));
    } catch {
      return undefined; // no canvas to read it on: it is drawn as an image still loading
    }
  }
}

const stores = new WeakMap<object, OneInkPictures>();

/** The pictures made from the images of `images`: one store for every view that draws them. */
export function oneInkPictures(images: Pick<ImageCache, "get">): OneInkPictures {
  const known = stores.get(images);
  if (known) return known;
  const store = new OneInkPictures(images);
  stores.set(images, store);
  return store;
}
