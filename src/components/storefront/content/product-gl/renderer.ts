import { PRODUCT_LOOKS } from "@/components/storefront/home/data/product-looks";
import { PICTURE, type Artwork } from "@/components/storefront/home/showcase-print";

import { FRAGMENT, VERTEX } from "./shader";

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
}

export interface Textures {
  photo: WebGLTexture;
  art: WebGLTexture;
}

const UNIFORMS = [
  "tall",
  "photo",
  "art",
  "wide",
  "wallTop",
  "wallFoot",
  "stand",
  "turn",
  "slip",
  "dent",
  "lamp",
] as const;

function build(gl: WebGL2RenderingContext) {
  const program = gl.createProgram();
  for (const [type, source] of [
    [gl.VERTEX_SHADER, VERTEX],
    [gl.FRAGMENT_SHADER, FRAGMENT],
  ] as const) {
    const shader = gl.createShader(type);
    if (!shader) return null;
    gl.shaderSource(shader, source);
    gl.compileShader(shader);
    gl.attachShader(program, shader);
  }
  gl.linkProgram(program);
  if (!gl.getProgramParameter(program, gl.LINK_STATUS)) return null;
  gl.useProgram(program);
  gl.bindBuffer(gl.ARRAY_BUFFER, gl.createBuffer());
  gl.bufferData(gl.ARRAY_BUFFER, new Float32Array([-1, -1, 3, -1, -1, 3]), gl.STATIC_DRAW);
  const corner = gl.getAttribLocation(program, "corner");
  gl.enableVertexAttribArray(corner);
  gl.vertexAttribPointer(corner, 2, gl.FLOAT, false, 0, 0);
  const at = Object.fromEntries(
    UNIFORMS.map((name) => [name, gl.getUniformLocation(program, name)]),
  ) as Record<(typeof UNIFORMS)[number], WebGLUniformLocation | null>;
  gl.uniform1i(at.photo, 0);
  gl.uniform1i(at.art, 1);
  return at;
}

/**
 * One hidden WebGL surface draws every product of the page, one at a time, and each picture is copied to the canvas it
 * belongs to: a browser allows few such surfaces, and a page shows many products.
 */
export class ProductRenderer {
  private constructor(
    private readonly gl: WebGL2RenderingContext,
    private readonly at: NonNullable<ReturnType<typeof build>>,
  ) {}

  static create(): ProductRenderer | null {
    const gl = document.createElement("canvas").getContext("webgl2", {
      alpha: true,
      premultipliedAlpha: true,
      antialias: false,
      depth: false,
    });
    const at = gl && build(gl);
    return gl && at ? new ProductRenderer(gl, at) : null;
  }

  get lost() {
    return this.gl.isContextLost();
  }

  private texture(source: TexImageSource, round: boolean): WebGLTexture {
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

  textures(photo: HTMLImageElement, artwork: Artwork, round: boolean): Textures {
    return { photo: this.texture(photo, false), art: this.texture(artwork.flat, round) };
  }

  free({ photo, art }: Textures) {
    this.gl.deleteTexture(photo);
    this.gl.deleteTexture(art);
  }

  draw(target: HTMLCanvasElement, code: ProductCode, made: Textures, pose: Pose, shelf: boolean) {
    const { gl, at } = this;
    const look = PRODUCT_LOOKS[code];
    const ctx = target.getContext("2d");
    if (!look || !ctx) return;
    const { width, height } = target;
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
    gl.viewport(0, 0, width, height);
    gl.clearColor(0, 0, 0, 0);
    gl.clear(gl.COLOR_BUFFER_BIT);
    gl.activeTexture(gl.TEXTURE0);
    gl.bindTexture(gl.TEXTURE_2D, made.photo);
    gl.activeTexture(gl.TEXTURE1);
    gl.bindTexture(gl.TEXTURE_2D, made.art);
    gl.uniform1f(at.tall, TALL);
    gl.uniform1f(at.wide, width);
    const plastic = look.surface === "plastic" ? 1 : 0;
    gl.uniform4f(at.wallTop, shape.top, sides[0]!, sides[1]!, plastic);
    gl.uniform4f(at.wallFoot, shape.bottom, sides[2]!, sides[3]!, look.shape === "BAG" ? 1 : 0);
    gl.uniform4f(at.stand, look.foot, look.base[0], look.base[1], shelf ? 1 : 0);
    gl.uniform1f(at.turn, pose.turn);
    gl.uniform1f(at.slip, pose.slip);
    gl.uniform1f(at.dent, pose.dent);
    gl.uniform2f(at.lamp, pose.lamp[0], pose.lamp[1]);
    gl.drawArrays(gl.TRIANGLES, 0, 3);
    ctx.globalCompositeOperation = "copy";
    ctx.drawImage(surface, 0, surface.height - height, width, height, 0, 0, width, height);
  }
}
