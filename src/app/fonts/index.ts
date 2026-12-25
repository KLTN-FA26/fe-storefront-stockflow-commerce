import localFont from "next/font/local";
import { JetBrains_Mono } from "next/font/google";

/*
 * One family for the whole site, before and after signing in: headings, text and controls differ in size and weight
 * only. Its figures are all of one width, so amounts line up in a column.
 *
 * These are Google's own files of IBM Plex Sans (OFL.txt), one for each alphabet. They stand here because Google's
 * stylesheet gives đ, ă, ơ and ư to the third file as well: it was fetched late for them alone, and until it came every
 * Vietnamese word was set in two faces. Here each letter belongs to one file. `--font-sans` in globals.css joins them.
 */
const plexSans = localFont({
  src: "./plex-sans-latin.woff2",
  weight: "100 700",
  variable: "--font-plex",
  display: "swap",
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0000-00FF, U+0131, U+0152-0153, U+02BB-02BC, U+02C6, U+02DA, U+02DC, U+2000-206F, U+20AC, U+2122, U+2191, U+2193, U+2212, U+2215, U+FEFF, U+FFFD",
    },
  ],
});

const plexSansVietnamese = localFont({
  src: "./plex-sans-vietnamese.woff2",
  weight: "100 700",
  variable: "--font-plex-vi",
  display: "swap",
  adjustFontFallback: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0102-0103, U+0110-0111, U+0128-0129, U+0168-0169, U+01A0-01A1, U+01AF-01B0, U+0300-0301, U+0303-0304, U+0308-0309, U+0323, U+0329, U+1EA0-1EF9, U+20AB",
    },
  ],
});

/** For a name typed in another language; no page of ours needs it. */
const plexSansLatinExt = localFont({
  src: "./plex-sans-latin-ext.woff2",
  weight: "100 700",
  variable: "--font-plex-ext",
  display: "swap",
  adjustFontFallback: false,
  preload: false,
  declarations: [
    {
      prop: "unicode-range",
      value:
        "U+0100-0101, U+0104-010F, U+0112-0127, U+012A-0130, U+0132-0151, U+0154-0167, U+016A-019F, U+01A2-01AE, U+01B1-02BA, U+02BD-02C5, U+02C7-02CC, U+02CE-02D7, U+02DD-02FF, U+1D00-1DBF, U+1E00-1E9F, U+1EFA-1EFF, U+2C60-2C7F, U+A720-A7FF",
    },
  ],
});

/** Codes on the pages behind the session: no public page asks for it. */
const jetbrainsMono = JetBrains_Mono({
  variable: "--font-mono",
  subsets: ["latin"],
  display: "swap",
  preload: false,
});

export const fontVariables = [plexSans, plexSansVietnamese, plexSansLatinExt, jetbrainsMono]
  .map((font) => font.variable)
  .join(" ");
