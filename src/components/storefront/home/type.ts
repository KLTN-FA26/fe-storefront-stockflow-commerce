import { publicFace } from "@/components/storefront/content/public-face";

/**
 * The display face is the public pages' own. Upright and narrow it sets every headline; its italic belongs to the
 * visitor's name and to nothing else, in the opening headline and on everything the name is printed on. Figures, text
 * and controls stay in the site's own sans.
 */
export const serif = publicFace;

/** The face as a canvas takes it. */
export const SERIF_FAMILY = publicFace.style.fontFamily;
