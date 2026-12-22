import { Noto_Serif_Display } from "next/font/google";

/**
 * The home page's display face. Upright and narrow it sets every headline; its italic belongs to the visitor's own
 * name and to nothing else, in the opening headline and on everything the name is printed on. Figures, text and
 * controls stay in the site's own sans.
 */
export const serif = Noto_Serif_Display({
  subsets: ["latin", "vietnamese"],
  style: ["normal", "italic"],
  axes: ["wdth"],
  variable: "--font-serif",
  display: "swap",
});

/** The face as a canvas takes it. */
export const SERIF_FAMILY = serif.style.fontFamily;
