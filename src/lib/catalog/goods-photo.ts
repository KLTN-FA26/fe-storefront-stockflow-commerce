import { realImage } from "@/lib/product-image";

/** The product's own photograph. A placeholder's box is none, nor is the shop's logo, which stands in for one. */
export function goodsPhoto(src: string | null | undefined): string | undefined {
  const real = realImage(src);
  return real?.endsWith("/logo.png") ? undefined : real;
}

/**
 * Whether a photograph is the thing alone, with nothing around it. The media service keeps a picture that has see-through
 * parts as a PNG and makes a JPEG of every other, so the ending of its address says it. Cut out, the thing stands on the
 * ground of its kind; with a ground of its own, its picture lies there as a white card.
 */
export const isCutOut = (photo: string): boolean => /\.png(?:$|[?#])/i.test(photo);
