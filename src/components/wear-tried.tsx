import { DEFAULT_NAME, INKS } from "@/components/storefront/home/cup-demo-artwork";

/** Where `home/tried-print.ts` keeps what the visitor tried. */
const KEPT = "stockflow.tried-print";

const inks = Object.fromEntries(
  INKS.map(({ name, colour, second }) => [name, [colour, second] as const]),
);
const sample = [INKS[0]!.name, DEFAULT_NAME] as const;

/**
 * The picked ink on <html> before the first paint: it is kept in the browser, so the server's page has the sample's,
 * and a page loaded anew would change its colour under the reader's eyes. `data-tried="own"` hides what the server has
 * drawn with the sample's name until the page is awake; from then on `tried-print.ts` keeps the ink and says the name.
 * While all of it is still the sample's, nothing is set and the page keeps its own ink (home/page-ink.tsx).
 */
export const wearScript = `(function(){try{
var kept=JSON.parse(sessionStorage.getItem(${JSON.stringify(KEPT)})||"null");
var ink=kept&&${JSON.stringify(inks)}[kept.ink],sample=${JSON.stringify(sample)};
if(!ink||kept.ink===sample[0]&&(String(kept.name).trim()||sample[1])===sample[1])return;
var root=document.documentElement;
root.style.setProperty("--tried-ink",ink[0]);
root.style.setProperty("--tried-second",ink[1]);
root.dataset.tried="own";
}catch(e){}})();`;

export function WearTried() {
  return <script dangerouslySetInnerHTML={{ __html: wearScript }} />;
}
