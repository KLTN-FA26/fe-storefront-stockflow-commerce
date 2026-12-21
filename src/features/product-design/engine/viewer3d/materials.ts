import {
  CanvasTexture,
  FrontSide,
  MeshPhysicalMaterial,
  MeshStandardMaterial,
  RepeatWrapping,
  SRGBColorSpace,
  type ColorRepresentation,
  type Material,
  type Side,
  type Texture,
} from "three";

import type { MaterialKind } from "../template/schema";

export type ProductMaterials = {
  /** The unprinted parts: wall, rim, bottom, inside, hem and handles. */
  base: Material;
  /**
   * The artwork of one print area as a layer laid over the product (kltn-docs 01 §4.10, 2026-12-02): the texture is
   * transparent where nothing is printed, so the stock under it - the file's own material on a `.glb`, the base here on
   * a model built from figures - shows as it is. Always front-side; every call makes a new material.
   */
  print(texture: CanvasTexture): Material;
  /**
   * The base stock drawn on one face only, for the two sides of a single-sheet panel (the base
   * itself when it already draws only that side). Built on first use.
   */
  onlySide(side: Side): Material;
  /** Releases the base, every print and side material and the stock's own texture; print textures stay the caller's. */
  dispose(): void;
};

/** `side` is the base material's: a bag's single sheets are double-sided. Print materials are always front-side. */
export type MaterialOptions = { side?: Side };

const PAPER_ROUGHNESS = 0.85;
const KRAFT_ROUGHNESS = 0.9;
const KRAFT_BUMP_SCALE = 0.5;
/**
 * Clear PET as it reads on the studio's plain backdrop: a light tint at low opacity under a glossy
 * coat. A transmissive material (`transmission`) only shows what is behind it, and behind the cup
 * there is nothing, so the wall vanished and the ink floated in the air.
 */
const PET = {
  color: "hsl(205, 35%, 90%)",
  opacity: 0.3,
  roughness: 0.15,
  clearcoat: 1,
  clearcoatRoughness: 0.1,
} as const;
/** PP (added 2026-12-02): a milky, frosted plastic - more opaque and rougher than clear PET. */
const PP = {
  color: "hsl(40, 15%, 94%)",
  opacity: 0.6,
  roughness: 0.45,
  clearcoat: 0.3,
  clearcoatRoughness: 0.4,
} as const;
/** The artwork layer sits on the very surface it covers: pulled toward the camera so it always wins the depth test. */
const OVERLAY_OFFSET = {
  polygonOffset: true,
  polygonOffsetFactor: -1,
  polygonOffsetUnits: -1,
} as const;

/** How the stock looks unprinted; the shaded colours are written as HSL, the print itself is data. */
const STOCK_COLOR = {
  paper: "hsl(45, 20%, 96%)",
  kraftBrown: "#B4875A",
  kraftWhite: "hsl(40, 25%, 87%)",
} as const;

const FIBRE_SIZE = 256;
const FIBRE_COUNT = 700;
const FIBRE_REPEAT = 4;
const FIBRE_SEED = 20240611;
const SHADOW_SIZE = 128;

type Stock =
  | { type: "paper"; color: ColorRepresentation }
  | { type: "kraft"; color: ColorRepresentation }
  | { type: "plastic"; look: typeof PET | typeof PP };

/**
 * How the model built from the template's figures looks, by material code. Only the stand-in drawn until the `.glb` is
 * in (and the print layer's unused base) reads it: the `.glb` keeps its own material. A material the BE added later
 * (print materials are data, product owner 2026-12-20) is drawn as paper, so no new material needs code here.
 */
const STOCKS: Readonly<Partial<Record<MaterialKind, Stock>>> = {
  "paper-white": { type: "paper", color: STOCK_COLOR.paper },
  kraft: { type: "kraft", color: STOCK_COLOR.kraftBrown },
  "kraft-brown": { type: "kraft", color: STOCK_COLOR.kraftBrown },
  "kraft-white": { type: "kraft", color: STOCK_COLOR.kraftWhite },
  "pet-clear": { type: "plastic", look: PET },
  pp: { type: "plastic", look: PP },
};

const DEFAULT_STOCK: Stock = { type: "paper", color: STOCK_COLOR.paper };

/** A 2D canvas, or null where there is no 2D context (no DOM, jsdom): textures are then skipped, never thrown. */
function canvasContext(size: number): [HTMLCanvasElement, CanvasRenderingContext2D] | null {
  if (typeof document === "undefined") return null;
  const canvas = document.createElement("canvas");
  canvas.width = canvas.height = size;
  const context = canvas.getContext("2d");
  return context ? [canvas, context] : null;
}

/** Deterministic pseudo-random numbers in [0, 1), so the fibres look the same on every load. */
function seededRandom(seed: number): () => number {
  let state = seed >>> 0;
  return () => {
    state = (Math.imul(state, 1664525) + 1013904223) >>> 0;
    return state / 2 ** 32;
  };
}

/** Short light and dark strokes on a pale ground: multiplied into kraft colour and used as a bump map. */
function createFibreTexture(): CanvasTexture | null {
  const surface = canvasContext(FIBRE_SIZE);
  if (!surface) return null;
  const [canvas, ctx] = surface;
  const random = seededRandom(FIBRE_SEED);

  ctx.fillStyle = "hsl(0 0% 92%)";
  ctx.fillRect(0, 0, FIBRE_SIZE, FIBRE_SIZE);
  ctx.lineWidth = 1;
  for (let i = 0; i < FIBRE_COUNT; i++) {
    const [x, y] = [random() * FIBRE_SIZE, random() * FIBRE_SIZE];
    const [angle, length] = [random() * Math.PI, 6 + random() * 18];
    const lightness = random() < 0.5 ? 70 : 100;
    ctx.strokeStyle = `hsl(0 0% ${lightness}% / ${0.08 + random() * 0.12})`;
    ctx.beginPath();
    ctx.moveTo(x, y);
    ctx.lineTo(x + Math.cos(angle) * length, y + Math.sin(angle) * length);
    ctx.stroke();
  }

  const texture = new CanvasTexture(canvas);
  texture.wrapS = texture.wrapT = RepeatWrapping;
  texture.repeat.set(FIBRE_REPEAT, FIBRE_REPEAT);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

/** The soft dark blot under the product (black fading out radially), or null without a 2D context. */
export function createContactShadowTexture(): CanvasTexture | null {
  const surface = canvasContext(SHADOW_SIZE);
  if (!surface) return null;
  const [canvas, ctx] = surface;
  const centre = SHADOW_SIZE / 2;
  const gradient = ctx.createRadialGradient(centre, centre, 0, centre, centre, centre);
  gradient.addColorStop(0, "rgba(0, 0, 0, 0.45)");
  gradient.addColorStop(0.6, "rgba(0, 0, 0, 0.18)");
  gradient.addColorStop(1, "rgba(0, 0, 0, 0)");
  ctx.fillStyle = gradient;
  ctx.fillRect(0, 0, SHADOW_SIZE, SHADOW_SIZE);
  return new CanvasTexture(canvas);
}

function bundle(
  base: Material,
  makePrint: (texture: CanvasTexture) => Material,
  stockTexture: Texture | null = null,
): ProductMaterials {
  const printed: Material[] = [];
  const sides = new Map<Side, Material>();
  return {
    base,
    print(texture) {
      const material = makePrint(texture);
      printed.push(material);
      return material;
    },
    onlySide(side) {
      if (base.side === side) return base;
      let material = sides.get(side);
      if (!material) {
        material = base.clone();
        material.side = side;
        sides.set(side, material);
      }
      return material;
    },
    dispose() {
      base.dispose();
      for (const material of [...printed.splice(0), ...sides.values()]) material.dispose();
      sides.clear();
      stockTexture?.dispose();
    },
  };
}

/**
 * The materials for one stock, for a model built from the template's figures (a `.glb` keeps its own). Paper is a
 * rough standard material, kraft adds a procedural fibre texture, PET and PP are see-through plastics. Each print is a
 * transparent layer of ink over that base (`print`), never a repaint of the stock.
 */
export function createMaterials(
  kind: MaterialKind,
  { side = FrontSide }: MaterialOptions = {},
): ProductMaterials {
  const stock = STOCKS[kind] ?? DEFAULT_STOCK;
  switch (stock.type) {
    case "paper":
      return bundle(
        new MeshStandardMaterial({ color: stock.color, roughness: PAPER_ROUGHNESS, side }),
        (map) =>
          new MeshStandardMaterial({
            map,
            roughness: PAPER_ROUGHNESS,
            transparent: true,
            ...OVERLAY_OFFSET,
          }),
      );
    case "kraft": {
      const fibre = createFibreTexture();
      return bundle(
        new MeshStandardMaterial({
          color: stock.color,
          map: fibre,
          roughness: KRAFT_ROUGHNESS,
          side,
        }),
        (map) =>
          new MeshStandardMaterial({
            map,
            bumpMap: fibre,
            bumpScale: KRAFT_BUMP_SCALE,
            roughness: KRAFT_ROUGHNESS,
            transparent: true,
            ...OVERLAY_OFFSET,
          }),
        fibre,
      );
    }
    case "plastic": {
      const { look } = stock;
      // depthWrite off: see-through walls must not hide the far side of the cup behind them.
      const coat = {
        roughness: look.roughness,
        clearcoat: look.clearcoat,
        clearcoatRoughness: look.clearcoatRoughness,
        transparent: true,
        depthWrite: false,
      };
      return bundle(
        new MeshPhysicalMaterial({ ...coat, color: look.color, opacity: look.opacity, side }),
        // Opaque ink where printed, nothing elsewhere: the wall under it stays the plastic it is.
        (map) => new MeshPhysicalMaterial({ ...coat, map, ...OVERLAY_OFFSET }),
      );
    }
  }
}
