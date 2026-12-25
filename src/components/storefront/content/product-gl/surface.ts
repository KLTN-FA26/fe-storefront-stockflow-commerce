import { ProductRenderer } from "./renderer";

import type { Trait } from "./shader";

let held: ProductRenderer | null = null;

/**
 * The page's one hidden WebGL surface with what a picture of these traits is drawn with, made when first asked for, and
 * again after the browser has taken it away (a driver that starts anew). Null where there is no WebGL.
 */
export async function surface(...traits: readonly Trait[]): Promise<ProductRenderer | null> {
  if (!held || held.lost) held = ProductRenderer.create();
  const by = held;
  return by && (await by.ready(...traits)) ? by : null;
}
