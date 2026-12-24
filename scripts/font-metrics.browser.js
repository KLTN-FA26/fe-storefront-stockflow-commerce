// Measures the studio fonts the way the studio measures them (`createCanvasMeasurer`: a 2D canvas, `measureText`),
// for the BE to lay a text element out without a browser (BE `TextMetrics`, design/font-metrics.json).
//
// Run it in the browser console of a studio page (/design/<id>), where next/font has declared the faces:
//   const json = await fontMetrics();  copy(json);
// then save the clipboard as font-metrics.json and gzip it into the BE:
//   gzip -9 -n -c font-metrics.json > be-backoffice-stockflow-commerce/src/main/resources/design/font-metrics.json.gz
//
// A new font: measure it alone, `fontMetrics(["mali"])`, and add its faces to the file, so the faces designs were
// checked with keep their numbers whatever the browser that measures.
//
// Faces are the studio's (`src/app/(studio)/design/fonts.ts`, `STUDIO_FONTS`): weight 400 and 700, italic only where
// the registry says the family has one. A letter's width and each pair's kerning (the pair's width minus its two
// letters') are measured at `SIZE` px, so they read as units of a `SIZE`-unit em; a pair off by one unit is rounding,
// not kerning, and is left out. A family with one weight is bolded
// by the browser exactly as the studio's canvas bolds it, so its 700 is measured, not assumed.
// eslint-disable-next-line @typescript-eslint/no-unused-vars
async function fontMetrics(only) {
  const SIZE = 2000;
  const STUDIO = {
    "be-vietnam-pro": { family: "Be Vietnam Pro", italic: true },
    montserrat: { family: "Montserrat", italic: true },
    "roboto-slab": { family: "Roboto Slab", italic: false },
    "playfair-display": { family: "Playfair Display", italic: true },
    oswald: { family: "Oswald", italic: false },
    "dancing-script": { family: "Dancing Script", italic: false },
    lobster: { family: "Lobster", italic: false },
    pacifico: { family: "Pacifico", italic: false },
    "amatic-sc": { family: "Amatic SC", italic: false },
    "yeseva-one": { family: "Yeseva One", italic: false },
    mali: { family: "Mali", italic: true },
    "great-vibes": { family: "Great Vibes", italic: false },
    "alfa-slab-one": { family: "Alfa Slab One", italic: false },
    bungee: { family: "Bungee", italic: false },
  };
  const ranges = [
    [0x20, 0x7e],
    [0xa0, 0xff],
    [0x102, 0x103],
    [0x110, 0x111],
    [0x128, 0x129],
    [0x168, 0x169],
    [0x1a0, 0x1a1],
    [0x1af, 0x1b0],
    [0x1ea0, 0x1ef9],
    [0x2013, 0x2014],
    [0x2018, 0x2019],
    [0x201c, 0x201d],
    [0x2026, 0x2026],
    [0x20ab, 0x20ab],
  ];
  const cps = ranges.flatMap(([from, to]) =>
    Array.from({ length: to - from + 1 }, (_, i) => from + i),
  );
  const text = String.fromCodePoint(...cps);
  const ctx = document.createElement("canvas").getContext("2d");
  const faces = {};
  for (const [code, { family, italic }] of Object.entries(STUDIO)) {
    if (only && !only.includes(code)) continue;
    for (const slant of italic ? [false, true] : [false]) {
      for (const weight of [400, 700]) {
        const face = `${slant ? "italic " : ""}${weight} ${SIZE}px "${family}"`;
        // Loaded by its own family only: the `local()` fallback face rejects the load.
        await document.fonts.load(face, text);
        ctx.font = `${face}, "${family} Fallback"`;
        const width = (s) => ctx.measureText(s).width;
        const single = new Map(cps.map((cp) => [cp, width(String.fromCodePoint(cp))]));
        const advances = Object.fromEntries(cps.map((cp) => [cp, Math.round(single.get(cp))]));
        const kerning = {};
        const letters = cps.filter((cp) => cp > 0x20);
        for (const a of letters)
          for (const b of letters) {
            const pair = width(String.fromCodePoint(a, b));
            const delta = Math.round(pair - single.get(a) - single.get(b));
            if (Math.abs(delta) >= 2) kerning[`${a},${b}`] = delta;
          }
        faces[`${code}|${slant ? "italic" : "normal"}|${weight}`] = {
          unitsPerEm: SIZE,
          advances,
          kerning,
        };
      }
    }
  }
  return JSON.stringify({
    source: "studio canvas measureText, scripts/font-metrics.browser.js",
    faces,
  });
}
