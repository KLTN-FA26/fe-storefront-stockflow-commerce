import { loadArtwork } from "@/components/storefront/home/cup-demo-artwork";
import { PRODUCT_LOOKS } from "@/components/storefront/home/data/product-looks";
import { artworkOf, type Artwork } from "@/components/storefront/home/showcase-print";

import type { ProductCode } from "@/content/pages/products";

import type { ProductRenderer } from "./renderer";

/** What is printed on a product. */
export interface Print {
  name: string;
  /** The ink's own colour. */
  colour: string;
}

/** `null` for a product nothing is printed on. */
export const keyOf = (code: ProductCode, print: Print | null) =>
  print ? `${code} ${print.colour} ${print.name}` : "bare";

/** A moment in which the browser has nothing better to do; Safari has no such moment, there it is a moment later. */
export const idle = () =>
  new Promise<void>((then) => {
    if (typeof requestIdleCallback === "function")
      requestIdleCallback(() => then(), { timeout: 300 });
    else setTimeout(then, 30);
  });

/** A product's photograph, bare, decoded beside the page. */
export async function photograph(src: string): Promise<ImageBitmap> {
  const answer = await fetch(src, { priority: "low" });
  if (!answer.ok) throw new Error(`${src}: ${answer.status}`);
  return createImageBitmap(await answer.blob());
}

/** The print laid flat, drawn once its lettering is there. */
export async function artwork(code: ProductCode, { name, colour }: Print): Promise<Artwork> {
  await loadArtwork().catch(() => undefined);
  await idle();
  return artworkOf(PRODUCT_LOOKS[code]!, "FULL_WRAP", colour, name);
}

/** What one surface draws the page's products from: every photograph and every print once, however many show it. */
export class Goods {
  private readonly photos = new Map<string, Promise<WebGLTexture>>();
  private readonly prints = new Map<string, Promise<WebGLTexture>>();

  constructor(readonly gl: ProductRenderer) {}

  photo(code: ProductCode, src: string): Promise<WebGLTexture> {
    return this.once(this.photos, code, async () => {
      const photo = await photograph(src);
      await idle();
      const texture = this.gl.texture(photo, false);
      photo.close();
      return texture;
    });
  }

  print(code: ProductCode, print: Print | null): Promise<WebGLTexture> {
    return this.once(this.prints, keyOf(code, print), async () => {
      if (!print) return this.gl.texture(document.createElement("canvas"), false);
      const { flat } = await artwork(code, print);
      await idle();
      return this.gl.texture(flat, PRODUCT_LOOKS[code]!.shape === "CUP");
    });
  }

  /** Frees every print but these. */
  keep(keys: ReadonlySet<string>) {
    for (const [key, made] of this.prints) {
      if (keys.has(key)) continue;
      this.prints.delete(key);
      this.freed(made);
    }
  }

  free() {
    for (const all of [this.photos, this.prints]) {
      all.forEach((made) => this.freed(made));
      all.clear();
    }
  }

  private freed(made: Promise<WebGLTexture>) {
    made.then(
      (texture) => this.gl.free(texture),
      () => undefined,
    );
  }

  /** One that did not come is asked for again the next time. */
  private once(
    all: Map<string, Promise<WebGLTexture>>,
    key: string,
    make: () => Promise<WebGLTexture>,
  ): Promise<WebGLTexture> {
    const known = all.get(key);
    if (known) return known;
    const made = make();
    all.set(key, made);
    made.catch(() => all.delete(key));
    return made;
  }
}
