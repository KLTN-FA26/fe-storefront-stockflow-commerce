/**
 * Seeded catalogue images on the demo BE are `placehold.co` URLs that draw the SKU on a grey box
 * ("HOP-BANH-M", "LY-GIAY-12OZ"): no stored file, and to a customer they read as an unfinished site
 * (UI/UX 27/11, sf-01). The storefront treats them, and the other placeholder services, as "no
 * image" and shows a photograph of the product's kind instead (`components/storefront/desk/goods.ts`).
 */
const PLACEHOLDER_HOSTS = ["placehold.co", "placehold.it", "via.placeholder.com", "dummyimage.com"];

export function isPlaceholderImage(src: string | null | undefined): boolean {
  if (!src) return false;
  try {
    const host = new URL(src).hostname.toLowerCase();
    return PLACEHOLDER_HOSTS.some((known) => host === known || host.endsWith(`.${known}`));
  } catch {
    // A relative path (a local asset) is a real image.
    return false;
  }
}

/** A real image to show, or undefined when there is none (absent, or a placeholder service). */
export const realImage = (src: string | null | undefined): string | undefined =>
  src && !isPlaceholderImage(src) ? src : undefined;
