import { realImage } from "@/lib/product-image";

/** The product's own photograph. A placeholder's box is none, nor is the shop's logo, which stands in for one. */
export function goodsPhoto(src: string | null | undefined): string | undefined {
  const real = realImage(src);
  return real?.endsWith("/logo.png") ? undefined : real;
}
