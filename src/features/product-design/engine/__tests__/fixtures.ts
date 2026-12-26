import type {
  DesignLibrary,
  DrawingElement,
  ImageElement,
  LibraryDrawing,
  ShapeElement,
  TextElement,
} from "../document/schema";
import { createSizer } from "../geometry/element";
import type { Ctx2D } from "../render/execute";
import { fontSizePx, type FontRegistry, type TextMeasurer } from "../render/fonts";
import { createSurfaces } from "../surfaces";
import type { CustomizationTemplate, PrintArea } from "../template/schema";

/**
 * Shared engine test fixtures. `cup12oz` is the spec §4.3 worked example: a conical 12 oz paper
 * cup whose body band unrolls into an annular sector (trim radii 230.04–327.05 mm).
 */
export const cup12oz: CustomizationTemplate = {
  templateId: "tpl-cup12-body",
  code: "CUP12-BODY",
  name: "Ly giấy 12oz – in thân ly",
  sku: "CUP-PAPER-12OZ-WHT",
  minDpi: 300,
  allowedFileFormats: ["image/png", "image/jpeg", "image/webp"],
  maxFileSizeMb: 20,
  allowedFontCodes: null,
  model: {
    kind: "parametric-cup",
    topDiameterMm: 90,
    bottomDiameterMm: 60,
    heightMm: 110,
    rimMm: 3,
    bandTopOffsetMm: 6,
    bandBottomOffsetMm: 8,
    material: "paper-white",
  },
  stock: { code: "paper-white", name: "Giấy trắng", tone: "WHITE" },
  printAreas: [
    {
      code: "BODY",
      name: "Thân ly",
      xMm: 0,
      yMm: 0,
      widthMm: 269.39,
      heightMm: 117.43,
      shape: {
        type: "annular-sector",
        innerRadiusMm: 230.04,
        outerRadiusMm: 327.05,
        sweepRad: 0.84894,
      },
      uvMapping: { meshPart: "body" },
    },
  ],
};

function flatFace(
  code: PrintArea["code"],
  name: string,
  widthMm: number,
  heightMm: number,
): PrintArea {
  return {
    code,
    name,
    xMm: 0,
    yMm: 0,
    widthMm,
    heightMm,
    shape: { type: "rect" },
    uvMapping: { meshPart: code.toLowerCase() },
  };
}

const bagFace = (code: PrintArea["code"], name: string, widthMm: number) =>
  flatFace(code, name, widthMm, 280);

/** Medium kraft bag printed on all four faces; printable height = 320 − 40 mm top fold. */
export const bagM: CustomizationTemplate = {
  templateId: "tpl-bagm-4f",
  code: "BAGM-4F",
  name: "Túi kraft size M – in 4 mặt",
  sku: "BAG-KRAFT-M",
  minDpi: 300,
  allowedFileFormats: ["image/png", "image/jpeg", "image/webp"],
  maxFileSizeMb: 20,
  allowedFontCodes: null,
  model: {
    kind: "parametric-bag",
    widthMm: 260,
    gussetMm: 120,
    heightMm: 320,
    topFoldMm: 40,
    bottomMarginMm: 0,
    material: "kraft-brown",
  },
  stock: { code: "kraft-brown", name: "Kraft nâu", tone: "DARK" },
  printAreas: [
    bagFace("FRONT", "Mặt trước", 260),
    bagFace("BACK", "Mặt sau", 260),
    bagFace("LEFT", "Hông trái", 120),
    bagFace("RIGHT", "Hông phải", 120),
  ],
};

/** Medium cake box printed on all six faces: 200 mm along the front, 150 mm deep, 80 mm high. */
export const boxM: CustomizationTemplate = {
  ...bagM,
  templateId: "tpl-boxm-6f",
  code: "BOXM-6F",
  name: "Hộp giấy trắng cỡ M – in 6 mặt",
  sku: "BOX-WHITE-M",
  model: {
    kind: "parametric-box",
    widthMm: 200,
    depthMm: 150,
    heightMm: 80,
    material: "kraft-white",
  },
  stock: { code: "kraft-white", name: "Bìa kraft trắng", tone: "WHITE" },
  printAreas: [
    flatFace("TOP", "Mặt nắp", 200, 150),
    flatFace("FRONT", "Mặt trước", 200, 80),
    flatFace("BACK", "Mặt sau", 200, 80),
    flatFace("LEFT", "Mặt trái", 150, 80),
    flatFace("RIGHT", "Mặt phải", 150, 80),
    flatFace("BOTTOM", "Mặt đáy", 200, 150),
  ],
};

/** Inside the bag front safe area (260 × 280 mm face); the default placement of every element helper. */
const defaultPlacement = () => ({ u: 130, v: 140, rotationDeg: 0, scale: 1 });

/** A visible, unlocked text element; `overrides` replaces any field. */
export function textEl(id: string, overrides: Partial<TextElement> = {}): TextElement {
  return {
    id,
    type: "text",
    name: `Text ${id}`,
    hidden: false,
    locked: false,
    opacity: 1,
    placement: defaultPlacement(),
    content: "Xin chào",
    fontCode: "be-vietnam-pro",
    sizePt: 24,
    color: "#000000",
    align: "center",
    bold: false,
    italic: false,
    letterSpacingEm: 0,
    lineHeight: 1.2,
    ...overrides,
  };
}

/** A visible, unlocked 60 × 40 mm image element (1200 × 800 px = 508 DPI); `overrides` replaces any field. */
export function imageEl(id: string, overrides: Partial<ImageElement> = {}): ImageElement {
  return {
    id,
    type: "image",
    name: `Image ${id}`,
    hidden: false,
    locked: false,
    opacity: 1,
    placement: defaultPlacement(),
    assetId: "asset-1",
    naturalWidthPx: 1200,
    naturalHeightPx: 800,
    widthMm: 60,
    heightMm: 40,
    flipX: false,
    flipY: false,
    ...overrides,
  };
}

/** A visible, unlocked drawing element with no strokes; `overrides` replaces any field. */
export function drawingEl(id: string, overrides: Partial<DrawingElement> = {}): DrawingElement {
  return {
    id,
    type: "drawing",
    name: `Drawing ${id}`,
    hidden: false,
    locked: false,
    opacity: 1,
    placement: defaultPlacement(),
    strokes: [],
    ...overrides,
  };
}

/** A library drawing of two colours, 1000 × 750 units: a full box and a round hole-less leaf over its middle. */
export const LEAF: LibraryDrawing = {
  name: "Vòng lá",
  width: 1000,
  height: 750,
  shapes: [
    { slot: 0, rule: "nonzero", d: "M 0 0 L 1000 0 L 1000 750 L 0 750 Z" },
    {
      slot: 1,
      rule: "evenodd",
      d: "M 300 375 C 300 200 700 200 700 375 C 700 550 300 550 300 375 Z",
    },
  ],
};
export const LEAF_KEY = "a".repeat(64);
export const LIBRARY: DesignLibrary = { [LEAF_KEY]: LEAF };

/** A visible, unlocked 40 × 30 mm shape of `LEAF`; `overrides` replaces any field. */
export function shapeEl(id: string, overrides: Partial<ShapeElement> = {}): ShapeElement {
  return {
    id,
    type: "shape",
    name: "Vòng lá",
    hidden: false,
    locked: false,
    opacity: 1,
    placement: defaultPlacement(),
    drawing: LEAF_KEY,
    colors: ["#1F4D3A", "#C98D4E"],
    widthMm: 40,
    heightMm: 30,
    flipX: false,
    flipY: false,
    ...overrides,
  };
}

/** A font registry with one family that ships bold and italic faces and one that has neither. */
export const FONTS: FontRegistry = {
  "be-vietnam-pro": { label: "Be Vietnam Pro", family: "Be Vietnam Pro", bold: true, italic: true },
  lobster: { label: "Lobster", family: "Lobster", bold: false, italic: false },
};

/** Deterministic measurer: 0.5 em per code point, ascent 0.8 em, descent 0.2 em (px at the size in `fontCss`). */
export const fakeMeasure: TextMeasurer = (text, fontCss) => {
  const em = fontSizePx(fontCss);
  return { width: [...text].length * 0.5 * em, ascent: 0.8 * em, descent: 0.2 * em };
};

export const bagFront = createSurfaces(bagM).byCode.FRONT!;
export const cupBody = createSurfaces(cup12oz).byCode.BODY!;

/** Element sizer over `FONTS` and `fakeMeasure`. */
export const sizer = createSizer(FONTS, fakeMeasure);

/** One recorded `Ctx2D` method call: `[method, ...args]`. */
export type RecordedCall = [method: string, ...args: unknown[]];

/**
 * A fake `Ctx2D` that records what it is asked to do. `calls` holds the method calls, `sets` every
 * value assigned to each property (in order), and `log` both interleaved (property sets appear as
 * `["=fillStyle", value]`) for the tests that care about ordering. Properties read back the last
 * value set, like a real context.
 */
export type RecordingCtx = {
  ctx: Ctx2D;
  calls: RecordedCall[];
  sets: Record<string, unknown[]>;
  log: RecordedCall[];
};

const CTX_METHODS = new Set([
  "save",
  "restore",
  "setTransform",
  "transform",
  "beginPath",
  "moveTo",
  "lineTo",
  "bezierCurveTo",
  "arc",
  "closePath",
  "clip",
  "fill",
  "stroke",
  "fillRect",
  "drawImage",
  "fillText",
  "strokeText",
  "rotate",
  "clearRect",
  "translate",
  "scale",
  "getImageData",
  "putImageData",
  "createImageData",
  "setLineDash",
]);

/** What a method answers besides being recorded; pixel reads answer a fresh canvas's pixels. */
type MethodResults = Record<string, (...args: unknown[]) => unknown>;

const blankPixels = (width: unknown, height: unknown) => ({
  data: new Uint8ClampedArray(Number(width) * Number(height) * 4),
  width: Number(width),
  height: Number(height),
});

const DEFAULT_RESULTS: MethodResults = {
  getImageData: (_sx, _sy, sw, sh) => blankPixels(sw, sh),
  createImageData: (sw, sh) => blankPixels(sw, sh),
};

type RecordingOptions = {
  /** Whether the fake supports `letterSpacing` (`"letterSpacing" in ctx`), like Chrome and Safari 17+. */
  letterSpacing?: boolean;
  /** Width `measureText` reports for a string (default 0). */
  glyphWidth?: (text: string) => number;
  /** What some methods do besides being recorded (a fake with real pixels); their result is returned. */
  methods?: MethodResults;
};

export function recordingCtx(opts: RecordingOptions = {}): RecordingCtx {
  const calls: RecordedCall[] = [];
  const log: RecordedCall[] = [];
  const sets: Record<string, unknown[]> = {};
  const values: Record<string, unknown> = {};
  const ctx = new Proxy({} as Record<string, unknown>, {
    has(_target, prop) {
      if (typeof prop !== "string") return false;
      if (prop === "letterSpacing") return opts.letterSpacing === true;
      return CTX_METHODS.has(prop) || prop in values;
    },
    get(_target, prop) {
      if (typeof prop !== "string") return undefined;
      if (prop === "measureText") {
        return (text: string) => {
          calls.push([prop, text]);
          log.push([prop, text]);
          return { width: opts.glyphWidth?.(text) ?? 0 };
        };
      }
      if (!CTX_METHODS.has(prop)) return values[prop];
      return (...args: unknown[]) => {
        calls.push([prop, ...args]);
        log.push([prop, ...args]);
        return (opts.methods?.[prop] ?? DEFAULT_RESULTS[prop])?.(...args);
      };
    },
    set(_target, prop, value) {
      if (typeof prop !== "string") return false;
      (sets[prop] ??= []).push(value);
      log.push([`=${prop}`, value]);
      values[prop] = value;
      return true;
    },
  }) as unknown as Ctx2D;
  return { ctx, calls, sets, log };
}

/** A valid 1 × 1 px opaque red PNG, the smallest raster the PDF builders accept. */
export const PNG_1x1: Uint8Array = Uint8Array.from(
  atob(
    "iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR4nGP4z8DwHwAFAAH/iZk9HQAAAABJRU5ErkJggg==",
  ),
  (char) => char.charCodeAt(0),
);

const be32 = (n: number) => [(n >>> 24) & 255, (n >>> 16) & 255, (n >>> 8) & 255, n & 255];
const be16 = (n: number) => [(n >>> 8) & 255, n & 255];
const le16 = (n: number) => [n & 255, (n >>> 8) & 255];
const le24 = (n: number) => [n & 255, (n >>> 8) & 255, (n >>> 16) & 255];
const ascii = (text: string) => [...text].map((char) => char.charCodeAt(0));

/** A PNG header (signature + IHDR, as large as `width × height` says); not a decodable image. */
export function pngBytes(width: number, height: number): Uint8Array<ArrayBuffer> {
  return Uint8Array.from([
    ...[0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a],
    ...be32(13),
    ...ascii("IHDR"),
    ...be32(width),
    ...be32(height),
    ...[8, 6, 0, 0, 0],
    ...be32(0), // CRC, unchecked
  ]);
}

/**
 * A JPEG up to its frame header: SOI, a JFIF APP0 and a quantisation table to skip, then the
 * frame header `sof` marker (0xC0 baseline, 0xC2 progressive, …).
 */
export function jpegBytes(width: number, height: number, sof = 0xc0): Uint8Array<ArrayBuffer> {
  return Uint8Array.from([
    ...[0xff, 0xd8],
    ...[0xff, 0xe0, ...be16(16), ...ascii("JFIF"), 0, 1, 1, 0, ...be16(1), ...be16(1), 0, 0],
    ...[0xff, 0xdb, ...be16(5), 0, 1, 2],
    ...[0xff, sof, ...be16(11), 8, ...be16(height), ...be16(width), 1, 1, 0x11, 0],
  ]);
}

/** A WebP header of the given flavour (`VP8` lossy, `VP8L` lossless, `VP8X` extended). */
export function webpBytes(
  kind: "VP8" | "VP8L" | "VP8X",
  width: number,
  height: number,
): Uint8Array<ArrayBuffer> {
  const chunk = (() => {
    switch (kind) {
      case "VP8":
        return [
          ...ascii("VP8 "),
          ...[10, 0, 0, 0],
          ...[0, 0, 0],
          ...[0x9d, 0x01, 0x2a],
          ...le16(width),
          ...le16(height),
        ];
      case "VP8L": {
        const bits = ((width - 1) & 0x3fff) | (((height - 1) & 0x3fff) << 14);
        return [...ascii("VP8L"), ...[5, 0, 0, 0], 0x2f, ...be32(bits).reverse()];
      }
      case "VP8X":
        return [
          ...ascii("VP8X"),
          ...[10, 0, 0, 0],
          ...[0, 0, 0, 0],
          ...le24(width - 1),
          ...le24(height - 1),
        ];
    }
  })();
  return Uint8Array.from([
    ...ascii("RIFF"),
    ...[chunk.length + 4, 0, 0, 0],
    ...ascii("WEBP"),
    ...chunk,
  ]);
}
