import {
  Alfa_Slab_One,
  Amatic_SC,
  Be_Vietnam_Pro,
  Bungee,
  Dancing_Script,
  Great_Vibes,
  Lobster,
  Mali,
  Montserrat,
  Oswald,
  Pacifico,
  Playfair_Display,
  Roboto_Slab,
  Yeseva_One,
} from "next/font/google";

import type { FontRegistry } from "@/features/product-design/engine";

// The studio's text fonts, self-hosted by next/font. Only the studio routes import this module, and `draft-drawing.tsx`
// once there is a draft to draw: next/font cannot run under Vitest, and the storefront must not pay for fourteen font
// families.
// `latin` is listed beside `vietnamese` because Google's `vietnamese` subset holds only the accented
// letters: without it every plain letter of a Vietnamese text would fall back to the system font.
// `preload: false`: the canvas asks for a face when it draws text, so the browser fetches the faces
// a design uses, not all of them up front. Options must be literals (next/font reads them statically).

// Static faces: weights and italics are listed explicitly.
const beVietnamPro = Be_Vietnam_Pro({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "700"],
  style: ["normal", "italic"],
  display: "swap",
  preload: false,
});
const lobster = Lobster({
  subsets: ["latin", "vietnamese"],
  weight: "400",
  display: "swap",
  preload: false,
});
const pacifico = Pacifico({
  subsets: ["latin", "vietnamese"],
  weight: "400",
  display: "swap",
  preload: false,
});
const amaticSc = Amatic_SC({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "700"],
  display: "swap",
  preload: false,
});
const mali = Mali({
  subsets: ["latin", "vietnamese"],
  weight: ["400", "700"],
  style: ["normal", "italic"],
  display: "swap",
  preload: false,
});
const yesevaOne = Yeseva_One({
  subsets: ["latin", "vietnamese"],
  weight: "400",
  display: "swap",
  preload: false,
});
const greatVibes = Great_Vibes({
  subsets: ["latin", "vietnamese"],
  weight: "400",
  display: "swap",
  preload: false,
});
const alfaSlabOne = Alfa_Slab_One({
  subsets: ["latin", "vietnamese"],
  weight: "400",
  display: "swap",
  preload: false,
});
const bungee = Bungee({
  subsets: ["latin", "vietnamese"],
  weight: "400",
  display: "swap",
  preload: false,
});

// Variable faces: one file covers regular and bold.
const montserrat = Montserrat({
  subsets: ["latin", "vietnamese"],
  style: ["normal", "italic"],
  display: "swap",
  preload: false,
});
const playfairDisplay = Playfair_Display({
  subsets: ["latin", "vietnamese"],
  style: ["normal", "italic"],
  display: "swap",
  preload: false,
});
const robotoSlab = Roboto_Slab({
  subsets: ["latin", "vietnamese"],
  display: "swap",
  preload: false,
});
const oswald = Oswald({
  subsets: ["latin", "vietnamese"],
  display: "swap",
  preload: false,
});
const dancingScript = Dancing_Script({
  subsets: ["latin", "vietnamese"],
  display: "swap",
  preload: false,
});

/**
 * `bold` / `italic` are true only for the families that ship a 700 / an italic face (and are asked for it above): the
 * browser would thicken or slant the others itself, and a print page with such a text has no outlines to draw.
 */
export const STUDIO_FONTS: FontRegistry = {
  "be-vietnam-pro": {
    label: "Be Vietnam Pro",
    family: beVietnamPro.style.fontFamily,
    bold: true,
    italic: true,
  },
  montserrat: {
    label: "Montserrat",
    family: montserrat.style.fontFamily,
    bold: true,
    italic: true,
  },
  "roboto-slab": {
    label: "Roboto Slab",
    family: robotoSlab.style.fontFamily,
    bold: true,
    italic: false,
  },
  "playfair-display": {
    label: "Playfair Display",
    family: playfairDisplay.style.fontFamily,
    bold: true,
    italic: true,
  },
  oswald: { label: "Oswald", family: oswald.style.fontFamily, bold: true, italic: false },
  "dancing-script": {
    label: "Dancing Script",
    family: dancingScript.style.fontFamily,
    bold: true,
    italic: false,
  },
  lobster: { label: "Lobster", family: lobster.style.fontFamily, bold: false, italic: false },
  pacifico: { label: "Pacifico", family: pacifico.style.fontFamily, bold: false, italic: false },
  "amatic-sc": { label: "Amatic SC", family: amaticSc.style.fontFamily, bold: true, italic: false },
  "yeseva-one": {
    label: "Yeseva One",
    family: yesevaOne.style.fontFamily,
    bold: false,
    italic: false,
  },
  mali: { label: "Mali", family: mali.style.fontFamily, bold: true, italic: true },
  "great-vibes": {
    label: "Great Vibes",
    family: greatVibes.style.fontFamily,
    bold: false,
    italic: false,
  },
  "alfa-slab-one": {
    label: "Alfa Slab One",
    family: alfaSlabOne.style.fontFamily,
    bold: false,
    italic: false,
  },
  bungee: { label: "Bungee", family: bungee.style.fontFamily, bold: false, italic: false },
};
