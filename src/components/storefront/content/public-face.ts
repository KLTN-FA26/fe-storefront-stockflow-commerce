import { Noto_Serif_Display } from "next/font/google";

/**
 * The display face of the public pages, the same as the home page's. Upright and narrow it sets the headings; its
 * italic is only for a customer's name where one is printed on a product.
 */
export const publicFace = Noto_Serif_Display({
  subsets: ["latin", "vietnamese"],
  style: ["normal", "italic"],
  axes: ["wdth"],
  variable: "--font-public-serif",
  display: "swap",
});
