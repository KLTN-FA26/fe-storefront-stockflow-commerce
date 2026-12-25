import { PRODUCT_LOOKS } from "@/components/storefront/home/data/product-looks";
import { PICTURE, sagOf, type Artwork } from "@/components/storefront/home/showcase-print";

import { fragment, type Trait, TRAITS, VERTEX } from "./shader";

import type { ProductCode } from "@/content/pages/products";

/** The picture and the strip of shelf under it, as a share of the picture's height. */
export const TALL = 1 + PICTURE.floor / PICTURE.height;

/** What is laid on the bare photograph this time. */
export interface Pose {
  /** How far the print has gone round, in turns. */
  turn: number;
  /** 0 to 1: how far the print is out of its place. */
  slip: number;
  /** 0 to 1: how far the wall has given. */
  dent: number;
  /** Where the light lies across a bag's face, 0 to 1, and how strong it is there. */
  lamp: readonly [at: number, strength: number];
  /** It stands before the yard's lamps: how much of its light comes from there, and how much darker it stands. */
  dusk?: readonly [lamps: number, darker: number];
  /** Looked at from so close that the pixels of the photograph and of the print would show. */
  near?: boolean;
  /** The print it is being given. */
  next?: Next | null;
}

export interface Next {
  art: WebGLTexture;
  /** On a cup it lies from here on, in turns. */
  from?: number;
  /** A bag has taken this much of it, 0 to 1. */
  show?: number;
  /** Or a press goes down the wall: how far the print has come, and how far the one before is gone, 0 to 1. */
  laid?: readonly [come: number, gone: number];
}

/** What it stands on: a floor that takes its shadow, or a wet one with its likeness in it as well. */
export type Floor = "dry" | "wet";

export interface Textures {
  /** Only the surface that made them can draw them: they are lost with it. */
  by: ProductRenderer;
  photo: WebGLTexture;
  art: WebGLTexture;
}

/** A part of a picture. */
export interface Part {
  x: number;
  y: number;
  width: number;
  height: number;
}
/** All of it, in shares. */
export const ALL: Part = { x: 0, y: 0, width: 1, height: 1 };

const UNIFORMS = [
  "view",
  "photo",
  "art",
  "next",
  "change",
  "laid",
  "wide",
  "wallTop",
  "wallFoot",
  "stand",
  "sag",
  "turn",
  "slip",
  "lamp",
  "dusk",
] as const;

interface Program {
  program: WebGLProgram;
  at: Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
}

/**
 * Compiled beside the page where the browser can: asked at once whether the program is ready, it would stop for as long
 * as that takes.
 */
async function build(
  gl: WebGL2RenderingContext,
  traits: readonly Trait[],
): Promise<Program | null> {
  // Asked for before the program: afterwards the browser answers only once that is compiled.
  const aside = gl.getExtension("KHR_parallel_shader_compile");
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, fragment(traits)],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  while (
    aside &&
    !gl.isContextLost() &&
    !gl.getProgramParameter(program, aside.COMPLETION_STATUS_KHR)
  )
    await new Promise((resolve) => setTimeout(resolve, 16));
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  const at = Object.fromEntries(
    UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]),
  ) as Program["at"];
  gl.uniform1i(at.photo, 0);
  gl.uniform1i(at.art, 1);
  gl.uniform1i(at.next, 2);
  // For the first drawing with a program the card takes longer than a frame lasts: a dot nobody sees gets it over with.
  gl.viewport(0, 0, 1, 1);
  gl.drawArrays(gl.TRIANGLES, 0, 3);
  gl.flush();
  return { program, at };
}

/** By which a program is known: its traits, in one order. */
const keyOf = (has: (trait: Trait) => boolean) => TRAITS.filter(has).join(" ");

/**
 * One hidden WebGL surface draws every product of the page, one at a time, and each picture is copied to the canvas it
 * belongs to: a browser allows few such surfaces, and a page shows many products.
 */
export class ProductRenderer {
  private readonly coming = new Map<string, Promise<boolean>>();
  private readonly programs = new Map<string, Program>();

  private constructor(private readonly gl: WebGL2RenderingContext) {
    gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
    gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
    gl.enableVertexAttribArray(0);
    gl.vertexAttribPointer(0, 2, gl.FLOAT, false, 0, 0);
  }

  static create(): ProductRenderer | null {
    const gl = document.createElement("canvas").getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
    });
    return gl && new ProductRenderer(gl);
  }

  /** Has what a picture with these traits is drawn with; false where that cannot be built. */
  ready(...traits: readonly Trait[]): Promise<boolean> {
    const key = keyOf((trait) => traits.includes(trait));
    let coming = this.coming.get(key);
    if (!coming) {
      coming = build(this.gl, traits).then((made) => {
        if (made) this.programs.set(key, made);
        return made !== null;
      });
      this.coming.set(key, coming);
    }
    return coming;
  }

  get lost() {
    return this.gl.isContextLost();
  }

  /** A picture to draw with; `round` when it goes round a cup and its ends meet. */
  texture(source: TexImageSource, round: boolean): WebGLTexture {
    const { gl } = this;
    const texture = gl.createTexture();
    gl.bindTexture(gl.TEXTURE_2D, texture);
    gl.pixelStorei(gl.UNPACK_PREMULTIPLY_ALPHA_WEBGL, true);
    gl.texImage2D(gl.TEXTURE_2D, 0, gl.RGBA, gl.RGBA, gl.UNSIGNED_BYTE, source);
    gl.generateMipmap(gl.TEXTURE_2D);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_MIN_FILTER, gl.LINEAR_MIPMAP_LINEAR);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_S, round ? gl.REPEAT : gl.CLAMP_TO_EDGE);
    gl.texParameteri(gl.TEXTURE_2D, gl.TEXTURE_WRAP_T, gl.CLAMP_TO_EDGE);
    return texture;
  }

  textures(photo: TexImageSource, artwork: Artwork, round: boolean): Textures {
    return { by: this, photo: this.texture(photo, false), art: this.texture(artwork.flat, round) };
  }

  free(...textures: WebGLTexture[]) {
    for (const texture of textures) this.gl.deleteTexture(texture);
  }

  /**
   * Draws the product to fill `target`, or, of a picture too large to be drawn in one go, one `part` of it, in pixels.
   * `cut` says how much of the product's picture the target holds, in shares of it. What it is drawn with is asked for
   * before (`ready`).
   */
  draw(
    target: HTMLCanvasElement,
    code: ProductCode,
    made: Textures,
    pose: Pose,
    floor: Floor,
    part: Part = { x: 0, y: 0, width: target.width, height: target.height },
    cut: Part = ALL,
  ) {
    const { gl } = this;
    const has = { WET: floor === "wet", NEAR: pose.near, DENTED: pose.dent > 0 };
    const used = this.programs.get(keyOf((trait) => Boolean(has[trait])));
    const look = PRODUCT_LOOKS[code];
    const ctx = target.getContext("2d");
    if (!used || !look || !ctx) return;
    const { program, at } = used;
    const { x, y, width, height } = part;
    const surface = gl.canvas as HTMLCanvasElement;
    if (surface.width < width || surface.height < height) {
      surface.width = Math.max(surface.width, width);
      surface.height = Math.max(surface.height, height);
    }
    const shape = look.shape === "BAG" ? look.panel : look.wall;
    const sides =
      "leftTop" in shape
        ? [shape.leftTop, shape.rightTop, shape.leftBottom, shape.rightBottom]
        : [shape.left, shape.right, shape.left, shape.right];
    gl.useProgram(program);
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, made.photo);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, made.art);
    gl.activeTexture(gl.TEXTURE2);
    gl.bindTexture(gl.TEXTURE_2D, pose.next?.art ?? made.art);
    // Never reached by any place round the wall, when there is no other print.
    gl.uniform2f(at.change, pose.next?.from ?? 1e6, pose.next?.show ?? 0);
    gl.uniform2f(at.laid, pose.next?.laid?.[0] ?? -1, pose.next?.laid?.[1] ?? -1);
    const [sx, sy] = [cut.width / target.width, (TALL * cut.height) / target.height];
    gl.uniform4f(at.view, cut.x + x * sx, TALL * cut.y + y * sy, width * sx, height * sy);
    gl.uniform1f(at.wide, target.width / cut.width);
    const plastic = look.surface === "plastic" ? 1 : 0;
    gl.uniform4f(at.wallTop, shape.top, sides[0]!, sides[1]!, plastic);
    gl.uniform4f(at.wallFoot, shape.bottom, sides[2]!, sides[3]!, look.shape === "BAG" ? 1 : 0);
    gl.uniform3f(at.stand, look.foot, look.base[0], look.base[1]);
    if (look.shape === "CUP") gl.uniform2f(at.sag, ...sagOf(look));
    gl.uniform1f(at.turn, pose.turn);
    gl.uniform1f(at.slip, pose.slip);
    gl.uniform2f(at.lamp, pose.lamp[0], pose.lamp[1]);
    gl.uniform2f(at.dusk, pose.dusk?.[0] ?? 0, pose.dusk?.[1] ?? 0);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    ctx.clearRect(x, y, width, height);
    ctx.drawImage(surface, 0, surface.height - height, width, height, x, y, width, height);
  }
}
